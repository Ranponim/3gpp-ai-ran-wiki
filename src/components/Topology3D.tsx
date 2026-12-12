import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowUpRight, Compass, Pause, Play, RotateCcw } from 'lucide-react';
import { STRATUM_META } from '../data/catalogLabels';
import type { GraphRelationship, SpecDocument, StratumLayer } from '../types/spec';

import { linkClass, relationshipLabels, type ReaderTarget } from './PublishedEdition';
import type { ReaderTab } from './DocumentReader';

export interface Topology3DProps {
  readonly specs: SpecDocument[];
  readonly relationships: GraphRelationship[];
  readonly selectedSpecId: string;
  readonly onSelectSpec: (id: string) => void;
  readonly onOpenReader: (id: string, tab?: ReaderTab, target?: ReaderTarget) => void;
}

interface NodePosition {
  spec: SpecDocument;
  pos: THREE.Vector3;
  color: string;
}

export const Topology3D: React.FC<Topology3DProps> = ({
  specs,
  relationships,
  selectedSpecId,
  onSelectSpec,
  onOpenReader,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [activeStratum, setActiveStratum] = useState<'all' | StratumLayer>('all');
  const [hoveredSpec, setHoveredSpec] = useState<{
    spec: SpecDocument;
    x: number;
    y: number;
  } | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [autoRotate, setAutoRotate] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return true;
  });

  const selectedSpec = useMemo(
    () => specs.find((s) => s.id === selectedSpecId) || specs[0],
    [specs, selectedSpecId]
  );

  const selectedEdges = useMemo(() => relationships.filter(({ sourceDocumentId, targetDocumentId }) =>
    sourceDocumentId === selectedSpec?.id || targetDocumentId === selectedSpec?.id), [relationships, selectedSpec?.id]);
  const openEdge = React.useCallback((edge: GraphRelationship) => onOpenReader(edge.sourceDocumentId, 'source', {
    revisionId: edge.sourceRevisionId,
    sectionId: edge.sourceSectionId,
    range: edge.sourceRange,
    counterpart: {
      documentId: edge.targetDocumentId,
      revisionId: edge.targetRevisionId,
      sectionId: edge.targetSectionId ?? undefined,
      range: edge.targetRange ?? undefined,
      type: edge.type,
      inferred: edge.inferred,
    },
  }), [onOpenReader]);

  // Compute deterministic 3D coordinates per stratum
  const nodePositions = useMemo<NodePosition[]>(() => {
    const out: NodePosition[] = [];
    for (const stratum of STRATUM_META) {
      const group = specs.filter((s) => s.stratum === stratum.id);
      const radius = stratum.id === '3gpp-core-service' ? 4.4 : 3.4;
      group.forEach((spec, idx) => {
        const angle = (idx / Math.max(group.length, 1)) * Math.PI * 2 + (stratum.y * 0.35);
        const yJitter = (idx % 2 === 0 ? 0.14 : -0.14);
        out.push({
          spec,
          pos: new THREE.Vector3(
            Math.cos(angle) * radius,
            stratum.y * 0.62 + yJitter,
            Math.sin(angle) * radius
          ),
          color: stratum.color,
        });
      });
    }
    return out;
  }, [specs]);

  const cameraResetRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 380;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);

    let theta = 0.65;
    let phi = 1.16;
    let distance = 12.2;
    let targetTheta = theta;
    let targetPhi = phi;
    let targetDistance = distance;

    const updateCamera = () => {
      camera.position.set(
        distance * Math.sin(phi) * Math.cos(theta),
        distance * Math.cos(phi),
        distance * Math.sin(phi) * Math.sin(theta)
      );
      camera.lookAt(0, 0, 0);
    };
    updateCamera();

    cameraResetRef.current = () => {
      targetTheta = 0.65;
      targetPhi = 1.16;
      targetDistance = 12.2;
    };

    // Calm studio lighting
    const ambient = new THREE.AmbientLight(0xdbe6ff, 0.72);
    scene.add(ambient);
    const keyLight = new THREE.DirectionalLight(0xeef4ff, 1.35);
    keyLight.position.set(8, 12, 10);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x5b8def, 0.55);
    rimLight.position.set(-10, -4, -8);
    scene.add(rimLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Architectural strata orbital rings
    for (const stratum of STRATUM_META) {
      const visible = activeStratum === 'all' || activeStratum === stratum.id;
      const radius = stratum.id === '3gpp-core-service' ? 4.4 : 3.4;
      const ringGeo = new THREE.RingGeometry(radius - 0.025, radius + 0.025, 96);
      ringGeo.rotateX(Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: stratum.color,
        transparent: true,
        opacity: visible ? 0.24 : 0.06,
        side: THREE.DoubleSide,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.y = stratum.y * 0.62;
      rootGroup.add(ringMesh);
    }

    // Build lookup map
    const posMap = new Map<string, NodePosition>();
    nodePositions.forEach((n) => posMap.set(n.spec.id, n));

    const neighborIds = new Set<string>();
    if (selectedSpec) {
      neighborIds.add(selectedSpec.id);
      selectedSpec.upstream.forEach((id) => neighborIds.add(id));
      selectedSpec.downstream.forEach((id) => neighborIds.add(id));
      selectedSpec.related.forEach((id) => neighborIds.add(id));
      for (const edge of selectedEdges) {
        neighborIds.add(edge.sourceDocumentId);
        neighborIds.add(edge.targetDocumentId);
      }
    }

    const relationshipLines: THREE.Line[] = [];
    const outgoingEdges = new Map<string, GraphRelationship[]>();
    for (const edge of relationships) {
      const edges = outgoingEdges.get(edge.sourceDocumentId) ?? [];
      edges.push(edge);
      outgoingEdges.set(edge.sourceDocumentId, edges);
    }

    // Dependency arcs
    const drawnEdges = new Set<string>();
    for (const node of nodePositions) {
      const targets = [
        ...(outgoingEdges.get(node.spec.id) ?? []).map((edge) => ({ id: edge.targetDocumentId, kind: edge.type, edge })),
        ...node.spec.downstream.map((id) => ({ id, kind: 'downstream', edge: undefined })),
        ...node.spec.related.map((id) => ({ id, kind: 'related', edge: undefined })),
      ];

      for (const t of targets) {
        const targetNode = posMap.get(t.id);
        if (!targetNode) continue;
        const edgeKey = t.edge ? JSON.stringify([node.spec.id, t.id, t.kind]) : JSON.stringify([node.spec.id, t.id].sort());
        if (drawnEdges.has(edgeKey)) continue;
        drawnEdges.add(edgeKey);

        const isHighlighted =
          selectedSpec &&
          (node.spec.id === selectedSpec.id || t.id === selectedSpec.id);
        const matchesStratum =
          activeStratum === 'all' ||
          node.spec.stratum === activeStratum ||
          targetNode.spec.stratum === activeStratum;

        const mid = new THREE.Vector3()
          .addVectors(node.pos, targetNode.pos)
          .multiplyScalar(0.5);
        mid.multiplyScalar(0.82);

        const curve = new THREE.QuadraticBezierCurve3(node.pos, mid, targetNode.pos);
        const points = curve.getPoints(20);
        const lineGeo = new THREE.BufferGeometry().setFromPoints(points);

        const lineColor = isHighlighted
          ? t.kind === 'downstream' || t.edge?.inferred
            ? 0x5b8def
            : 0xffb960
          : 0x424752;

        const lineMat = new THREE.LineBasicMaterial({
          color: lineColor,
          transparent: true,
          opacity: isHighlighted ? 0.9 : matchesStratum ? 0.22 : 0.05,
        });
        const line = new THREE.Line(lineGeo, lineMat);
        if (t.edge && matchesStratum) {
          line.userData.edge = t.edge;
          relationshipLines.push(line);
        }
        rootGroup.add(line);
      }
    }

    // Node meshes
    const nodeMeshes: THREE.Mesh[] = [];
    const sphereGeo = new THREE.SphereGeometry(1, 24, 24);

    for (const item of nodePositions) {
      const isSelected = item.spec.id === selectedSpecId;
      const isNeighbor = neighborIds.has(item.spec.id);
      const inStratum = activeStratum === 'all' || item.spec.stratum === activeStratum;

      const scale = isSelected
        ? 0.24
        : item.spec.priority === 'P1'
          ? 0.165
          : item.spec.priority === 'P2'
            ? 0.13
            : 0.105;

      const mat = new THREE.MeshStandardMaterial({
        color: isSelected ? '#aec6ff' : item.color,
        roughness: 0.36,
        metalness: 0.22,
        emissive: isSelected ? new THREE.Color('#3b67c4') : new THREE.Color('#000000'),
        emissiveIntensity: isSelected ? 0.45 : 0,
        transparent: true,
        opacity: inStratum || isNeighbor ? 0.96 : 0.22,
      });

      const mesh = new THREE.Mesh(sphereGeo, mat);
      mesh.position.copy(item.pos);
      mesh.scale.setScalar(scale);
      mesh.userData = { spec: item.spec };
      rootGroup.add(mesh);
      nodeMeshes.push(mesh);

      if (isSelected) {
        const haloGeo = new THREE.RingGeometry(0.3, 0.36, 36);
        haloGeo.rotateX(Math.PI / 2);
        const haloMat = new THREE.MeshBasicMaterial({
          color: 0xaec6ff,
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
        });
        const halo = new THREE.Mesh(haloGeo, haloMat);
        halo.position.copy(item.pos);
        rootGroup.add(halo);
      }
    }

    // Interaction state
    const raycaster = new THREE.Raycaster();
    raycaster.params.Line = { threshold: 0.09 };
    const pointer = new THREE.Vector2();
    let isDragging = false;
    let dragDistance = 0;
    let prevX = 0;
    let prevY = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      dragDistance = 0;
      prevX = e.clientX;
      prevY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (isDragging) {
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        dragDistance += Math.abs(dx) + Math.abs(dy);
        targetTheta -= dx * 0.007;
        targetPhi = Math.max(0.35, Math.min(2.6, targetPhi - dy * 0.007));
        prevX = e.clientX;
        prevY = e.clientY;
      }

      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(nodeMeshes, false);

      if (hits.length > 0) {
        const spec = hits[0].object.userData.spec as SpecDocument;
        renderer.domElement.style.cursor = 'pointer';
        setHoveredSpec({
          spec,
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        });
      } else {
        renderer.domElement.style.cursor = isDragging ? 'grabbing' : raycaster.intersectObjects(relationshipLines).length ? 'pointer' : 'grab';
        setHoveredSpec(null);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (isDragging && dragDistance < 6) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(nodeMeshes, false);
        if (hits.length > 0) {
          const spec = hits[0].object.userData.spec as SpecDocument;
          onSelectSpec(spec.id);
        } else {
          const hit = raycaster.intersectObjects(relationshipLines)[0];
          if (hit) openEdge(hit.object.userData.edge as GraphRelationship);
        }
      }
      isDragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetDistance = Math.max(6.5, Math.min(18.5, targetDistance + e.deltaY * 0.008));
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 380;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let frameId = 0;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      if (autoRotate && !isDragging) {
        targetTheta += 0.0016;
      }
      theta += (targetTheta - theta) * 0.08;
      phi += (targetPhi - phi) * 0.08;
      distance += (targetDistance - distance) * 0.08;
      updateCamera();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      sphereGeo.dispose();
      renderer.dispose();
    };
  }, [activeStratum, autoRotate, nodePositions, onSelectSpec, openEdge, relationships, selectedEdges, selectedSpec, selectedSpecId]);

  return (
    <section className="flex flex-col rounded-xl border border-white/8 bg-[#151a22] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-[#aec6ff]" />
            <h2 className="font-display text-lg font-medium tracking-tight text-[#e1e2eb]">
              3D Standards Correlation Topology
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#8d909e]">
            7개 표준 계층(ITU-R → ITU-T → 3GPP Core → 6G → AI-RAN → RAN → NWDAF/보안) 간 상·하위 의존성 공간 맵
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className="flex items-center gap-1 rounded-md border border-white/10 bg-[#0b0e14] px-2.5 py-1 font-mono text-[11px] text-[#c3c6d4] hover:border-white/20 hover:text-[#e1e2eb]"
          >
            {autoRotate ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            <span>{autoRotate ? 'Pause' : 'Orbit'}</span>
          </button>
          <button
            type="button"
            onClick={() => cameraResetRef.current?.()}
            title="시점 초기화"
            className="flex items-center justify-center rounded-md border border-white/10 bg-[#0b0e14] p-1.5 text-[#c3c6d4] hover:border-white/20 hover:text-[#e1e2eb]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Stratum filter pills */}
      <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setActiveStratum('all')}
          className={`rounded-md px-2.5 py-1 font-mono text-[11px] transition-colors ${
            activeStratum === 'all'
              ? 'bg-[#5b8def] text-[#0b0e14] font-semibold'
              : 'border border-white/8 bg-[#0b0e14] text-[#8d909e] hover:text-[#e1e2eb]'
          }`}
        >
          All Strata ({specs.length})
        </button>
        {STRATUM_META.map((st) => {
          const isActive = activeStratum === st.id;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => setActiveStratum(st.id as StratumLayer)}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono text-[11px] transition-colors ${
                isActive
                  ? 'bg-[#272a31] text-[#e1e2eb] ring-1 ring-[#5b8def]/60'
                  : 'border border-white/8 bg-[#0b0e14] text-[#8d909e] hover:text-[#e1e2eb]'
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: st.color }}
              />
              <span>{st.label}</span>
            </button>
          );
        })}
      </div>

      {/* 3D Canvas Container */}
      <div className="relative mt-3.5 h-[340px] w-full overflow-hidden rounded-lg border border-white/8 bg-[#0b0e14]">
        {webglError ? (
          <div className="flex h-full flex-col justify-center gap-2 p-6">
            {STRATUM_META.map((st) => {
              const items = specs.filter((s) => s.stratum === st.id);
              return (
                <div
                  key={st.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-white/8 bg-[#151a22] px-3 py-2"
                >
                  <span className="font-mono text-[11px] text-[#c3c6d4]">{st.label}</span>
                  <div className="flex flex-wrap gap-1">
                    {items.slice(0, 5).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onSelectSpec(item.id)}
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                          item.id === selectedSpecId
                            ? 'bg-[#5b8def] text-[#0b0e14]'
                            : 'bg-[#0b0e14] text-[#aec6ff]'
                        }`}
                      >
                        {item.code}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div ref={containerRef} className="h-full w-full" />
        )}

        {/* Legend & Controls hint */}
        <div className="pointer-events-none absolute bottom-2.5 left-3 flex flex-wrap items-center gap-3 rounded-md bg-[#101319]/85 px-2.5 py-1 font-mono text-[10px] text-[#8d909e] backdrop-blur-sm">
          <span>드래그: 회전 · 스크롤: 줌 · 노드 클릭: 선택</span>
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-3 rounded bg-[#ffb960]" /> Cross-Ref
          </span>
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-3 rounded bg-[#5b8def]" /> Downstream
          </span>
        </div>

        {/* Hover Tooltip */}
        {hoveredSpec && (
          <div
            className="pointer-events-none absolute z-10 max-w-[240px] rounded-lg border border-white/15 bg-[#151a22]/95 px-3 py-2 shadow-xl backdrop-blur-sm"
            style={{
              left: Math.min(hoveredSpec.x + 12, 420),
              top: Math.max(hoveredSpec.y - 12, 12),
            }}
          >
            <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#aec6ff]">
              <span>{hoveredSpec.spec.code}</span>
              <span className="text-[#8d909e]">· {hoveredSpec.spec.release}</span>
            </div>
            <p className="mt-0.5 text-xs font-medium text-[#e1e2eb]">
              {hoveredSpec.spec.shortTitle}
            </p>
          </div>
        )}
      </div>

      {/* Inline Selected Node Preview Card */}
      {selectedSpec && (
        <div className="mt-3.5 flex flex-col justify-between gap-3 rounded-lg border border-white/10 bg-[#1b212c] p-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-[#aec6ff]">
                {selectedSpec.code}
              </span>
              <span className="rounded border border-white/10 bg-[#0b0e14] px-2 py-0.5 font-mono text-[10px] text-[#c3c6d4]">
                {selectedSpec.release}
              </span>
              <span className="rounded border border-white/10 bg-[#0b0e14] px-2 py-0.5 font-mono text-[10px] text-[#ffb960]">
                {selectedSpec.workingGroup}
              </span>
              <span className="font-mono text-[10px] text-[#8d909e]">
                공식 관계 {selectedEdges.length}건
              </span>
            </div>
            <p className="mt-1.5 truncate text-sm font-medium text-[#e1e2eb]">
              {selectedSpec.officialTitle}
            </p>
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#c3c6d4]">
              {selectedSpec.correlationNote}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenReader(selectedSpec.id)}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#5b8def] px-3.5 py-2 text-xs font-semibold text-[#0b0e14] transition-colors hover:bg-[#729ef4]"
            >
              <span>문서 학습하기</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
      {!!selectedEdges.length && (
        <ul aria-label="발행된 관계 근거" className="mt-3 space-y-2 rounded-lg border border-white/10 p-3">
          {selectedEdges.map((edge, index) => {
            const source = specs.find(({ id }) => id === edge.sourceDocumentId);
            const target = specs.find(({ id }) => id === edge.targetDocumentId);
            return (
              <li key={index} className="flex flex-wrap items-center gap-x-2 text-xs">
                <button type="button" onClick={() => openEdge(edge)} className={linkClass}>
                  {source?.code ?? edge.sourceDocumentId} → {target?.code ?? edge.targetDocumentId} · {relationshipLabels[edge.type]} · § {edge.sourceSectionId}
                </button>
                {edge.inferred && <span className="text-[#ffb960]">추론</span>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
