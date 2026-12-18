import React, { useEffect, useMemo, useRef, useState } from 'react';
import Globe from 'react-globe.gl';
import * as THREE from 'three';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function isValidCoord(lat, lng) {
  const la = Number(lat);
  const ln = Number(lng);
  if (Number.isNaN(la) || Number.isNaN(ln)) return false;
  if (la === 0 && ln === 0) return false;
  return la >= -90 && la <= 90 && ln >= -180 && ln <= 180;
}

// Fast spherical distance approximation in degrees for viewport clustering
function approxAngularDistDeg(lat1, lng1, lat2, lng2) {
  const dLat = lat1 - lat2;
  let dLng = Math.abs(lng1 - lng2);
  if (dLng > 180) dLng = 360 - dLng;
  const cosMid = Math.cos(((lat1 + lat2) * Math.PI) / 360);
  return Math.hypot(dLat, dLng * cosMid);
}

export default function GameGlobe({
  eventoActivo,
  puntosActivos = [],
  bengalas = [],
  heroFlare = null,
  impactLabel = null,
  impactRings = [],
  cameraTarget,
  spinBoost = false,
  onSelectEvento,
}) {
  const containerRef = useRef(null);
  const globeRef = useRef(null);
  const onSelectRef = useRef(onSelectEvento);
  onSelectRef.current = onSelectEvento;

  const [size, setSize] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));

  const [cameraPov, setCameraPov] = useState({
    lat: -14.4455,
    lng: -72.0844,
    altitude: 2.0,
  });

  const globeMaterial = useMemo(() => {
    return new THREE.MeshPhongMaterial({
      bumpScale: 12,
      specular: new THREE.Color('#38bdf8'),
      shininess: 22,
    });
  }, []);

  // Smart zoom-based clustering across 5,000+ real world locations for locked 60 FPS with pointsMerge={false}
  const visiblePoints = useMemo(() => {
    const featured = [];
    const catalog = [];

    for (const p of puntosActivos) {
      if (!isValidCoord(p.lat, p.lng)) continue;
      if (!p.isWorldCatalog || p.id === eventoActivo?.id || Number(p.energiaTotal || 0) > 0) {
        featured.push({ ...p, isFeaturedPoint: true });
      } else {
        catalog.push(p);
      }
    }

    const alt = cameraPov.altitude || 2.0;
    const camLat = Number(cameraPov.lat || 0);
    const camLng = Number(cameraPov.lng || 0);

    // Pick spatial clustering & viewport cone based on zoom altitude
    let resultCatalog = [];
    if (alt >= 1.65) {
      const cell = 5.5;
      const seenCell = new Set();
      for (const p of catalog) {
        const key = `${Math.round(Number(p.lat) / cell)}:${Math.round(Number(p.lng) / cell)}`;
        if (!seenCell.has(key)) {
          seenCell.add(key);
          resultCatalog.push(p);
          if (resultCatalog.length >= 780) break;
        }
      }
    } else if (alt >= 1.12) {
      const cell = 2.0;
      const seenCell = new Set();
      for (const p of catalog) {
        if (approxAngularDistDeg(Number(p.lat), Number(p.lng), camLat, camLng) > 68) continue;
        const key = `${Math.round(Number(p.lat) / cell)}:${Math.round(Number(p.lng) / cell)}`;
        if (!seenCell.has(key)) {
          seenCell.add(key);
          resultCatalog.push(p);
          if (resultCatalog.length >= 880) break;
        }
      }
    } else {
      for (const p of catalog) {
        if (approxAngularDistDeg(Number(p.lat), Number(p.lng), camLat, camLng) <= 38) {
          resultCatalog.push(p);
          if (resultCatalog.length >= 960) break;
        }
      }
    }

    return [...featured, ...resultCatalog];
  }, [puntosActivos, eventoActivo?.id, cameraPov]);

  // Top 12 hottest / priority celebrations as animated floating HTML markers
  const hotMarkers = useMemo(() => {
    const candidates = puntosActivos.filter(
      (p) => !p.isWorldCatalog && isValidCoord(p.lat, p.lng)
    );
    const sorted = [...candidates].sort((a, b) => {
      const eDiff = Number(b.energiaTotal || 0) - Number(a.energiaTotal || 0);
      if (eDiff !== 0) return eDiff;
      if (Boolean(b.fijadaEnPortada) !== Boolean(a.fijadaEnPortada)) {
        return b.fijadaEnPortada ? 1 : -1;
      }
      if (a.categoria === 'Grandes Capitales' && b.categoria !== 'Grandes Capitales') return -1;
      return 0;
    });

    // Deduplicate nearby coordinates slightly so the 12 floating pills don't overlap each other
    const picked = [];
    for (const ev of sorted) {
      if (picked.length >= 12) break;
      const tooClose = picked.some(
        (p) => approxAngularDistDeg(Number(p.lat), Number(p.lng), Number(ev.lat), Number(ev.lng)) < 5
      );
      if (!tooClose || ev.id === eventoActivo?.id) {
        picked.push(ev);
      }
    }
    return picked;
  }, [puntosActivos, eventoActivo?.id]);

  // Big vibrant parabolic arcs
  const arcosActivos = useMemo(() => {
    const secondary = bengalas
      .filter(
        (b) =>
          (!heroFlare || b.id !== heroFlare.id) &&
          isValidCoord(b.startLat, b.startLng) &&
          isValidCoord(b.endLat, b.endLng)
      )
      .slice(0, 16)
      .map((b) => ({
        startLat: Number(b.startLat),
        startLng: Number(b.startLng),
        endLat: Number(b.endLat),
        endLng: Number(b.endLng),
        color: heroFlare
          ? ['rgba(239,68,68,0.28)', 'rgba(251,191,36,0.24)']
          : b.esLegendaria
            ? ['#fbbf24', '#ef4444', '#22d3ee']
            : ['#ef4444', '#fbbf24', '#22d3ee'],
      }));

    if (
      heroFlare &&
      isValidCoord(heroFlare.startLat, heroFlare.startLng) &&
      isValidCoord(heroFlare.endLat, heroFlare.endLng)
    ) {
      secondary.push({
        startLat: Number(heroFlare.startLat),
        startLng: Number(heroFlare.startLng),
        endLat: Number(heroFlare.endLat),
        endLng: Number(heroFlare.endLng),
        color: ['#ef4444', '#fbbf24', '#22d3ee'],
      });
    }
    return secondary;
  }, [bengalas, heroFlare]);

  const labelsActivas = useMemo(() => {
    const labels = [];
    if (
      heroFlare &&
      isValidCoord(heroFlare.startLat, heroFlare.startLng) &&
      isValidCoord(heroFlare.endLat, heroFlare.endLng)
    ) {
      const midLat = (Number(heroFlare.startLat) + Number(heroFlare.endLat)) / 2;
      const midLng = (Number(heroFlare.startLng) + Number(heroFlare.endLng)) / 2;
      labels.push({
        lat: midLat,
        lng: midLng,
        text: `${heroFlare.alias} -> ${heroFlare.destinoFiesta}`,
      });
    }
    if (impactLabel && isValidCoord(impactLabel.lat, impactLabel.lng)) {
      labels.push({
        lat: Number(impactLabel.lat),
        lng: Number(impactLabel.lng),
        text: `${impactLabel.alias}: "${String(impactLabel.mensaje || '').slice(0, 48)}"`,
      });
    }
    return labels;
  }, [heroFlare, impactLabel]);

  const ringsCombined = useMemo(() => {
    const base = [];
    if (eventoActivo && isValidCoord(eventoActivo.lat, eventoActivo.lng) && impactRings.length === 0) {
      base.push({
        lat: Number(eventoActivo.lat),
        lng: Number(eventoActivo.lng),
      });
    }
    for (const r of impactRings) {
      if (isValidCoord(r.lat, r.lng)) {
        base.push({
          lat: Number(r.lat),
          lng: Number(r.lng),
        });
      }
    }
    return base;
  }, [eventoActivo, impactRings]);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          setSize({ width: Math.floor(width), height: Math.floor(height) });
        }
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe) return;

    const renderer = globe.renderer?.();
    if (renderer) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    }

    const scene = globe.scene?.();
    if (scene && !scene.userData.pulseLightsConfigured) {
      const cyanLight = new THREE.DirectionalLight('#38bdf8', 1.45);
      cyanLight.position.set(180, 120, 140);
      scene.add(cyanLight);

      const goldLight = new THREE.DirectionalLight('#fbbf24', 1.25);
      goldLight.position.set(-160, -70, 110);
      scene.add(goldLight);

      const ambient = new THREE.AmbientLight('#e2f1f8', 0.85);
      scene.add(ambient);

      scene.userData.pulseLightsConfigured = true;
    }

    const controls = globe.controls?.();
    let povTimer = null;
    const onControlChange = () => {
      if (povTimer) return;
      povTimer = setTimeout(() => {
        povTimer = null;
        const pov = globeRef.current?.pointOfView?.();
        if (pov && !Number.isNaN(pov.altitude)) {
          setCameraPov((prev) => {
            if (
              Math.abs(prev.altitude - pov.altitude) < 0.08 &&
              Math.abs(prev.lat - pov.lat) < 4 &&
              Math.abs(prev.lng - pov.lng) < 4
            ) {
              return prev;
            }
            return { lat: pov.lat, lng: pov.lng, altitude: pov.altitude };
          });
        }
      }, 220);
    };

    if (controls) {
      controls.autoRotate = !prefersReducedMotion();
      controls.autoRotateSpeed = 0.38;
      controls.enablePan = false;
      controls.minDistance = 175;
      controls.maxDistance = 480;
      controls.addEventListener?.('change', onControlChange);
    }

    const mq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    const handleMotionChange = (e) => {
      const ctrl = globeRef.current?.controls?.();
      if (ctrl && e.matches) {
        ctrl.autoRotate = false;
      }
    };
    mq?.addEventListener?.('change', handleMotionChange);

    globe.pointOfView({ lat: -14.4455, lng: -72.0844, altitude: 2.0 }, 0);
    return () => {
      if (povTimer) clearTimeout(povTimer);
      controls?.removeEventListener?.('change', onControlChange);
      mq?.removeEventListener?.('change', handleMotionChange);
    };
  }, []);

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe) return;
    const controls = globe.controls?.();
    if (!controls) return;
    if (spinBoost && !prefersReducedMotion()) {
      controls.autoRotate = true;
      controls.autoRotateSpeed = 18;
    } else if (cameraTarget) {
      controls.autoRotate = Boolean(cameraTarget.autoRotate) && !prefersReducedMotion();
      controls.autoRotateSpeed = 0.38;
    } else {
      controls.autoRotate = !prefersReducedMotion();
      controls.autoRotateSpeed = 0.38;
    }
  }, [spinBoost, cameraTarget]);

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe || !cameraTarget) return;

    const controls = globe.controls?.();
    if (controls) {
      controls.autoRotate = Boolean(cameraTarget.autoRotate) && !prefersReducedMotion();
      controls.autoRotateSpeed = 0.38;
    }

    const pov = {
      lat: Number(cameraTarget.lat),
      lng: Number(cameraTarget.lng),
      altitude: Math.max(0.75, Number(cameraTarget.altitude || 2.2)),
    };
    setCameraPov(pov);
    globe.pointOfView(pov, prefersReducedMotion() ? 0 : (cameraTarget.duration ?? 1500));
  }, [cameraTarget]);

  return (
    <div
      ref={containerRef}
      id="globe-container"
      className="fixed inset-0 w-screen h-[100dvh] z-0 flex items-center justify-center overflow-hidden"
    >
      <Globe
        ref={globeRef}
        width={size.width}
        height={size.height}
        backgroundColor="rgba(0,0,0,0)"
        globeImageUrl="/textures/earth-green.webp"
        bumpImageUrl="/textures/earth-topology.webp"
        globeMaterial={globeMaterial}
        showAtmosphere={true}
        atmosphereColor="#22d3ee"
        atmosphereAltitude={0.24}
        arcsData={arcosActivos}
        arcColor={(d) => d.color}
        arcAltitudeAutoScale={0.55}
        arcStroke={2.8}
        arcDashLength={0.45}
        arcDashGap={0.8}
        arcDashAnimateTime={1300}
        pointsData={visiblePoints}
        pointsMerge={false}
        pointResolution={4}
        pointsTransitionDuration={0}
        pointLat={(d) => Number(d.lat)}
        pointLng={(d) => Number(d.lng)}
        pointColor={(d) =>
          d.isFeaturedPoint
            ? Number(d.energiaTotal || 0) > 0 || d.fijadaEnPortada
              ? '#ef4444'
              : '#fbbf24'
            : d.colorArco || '#38bdf8'
        }
        pointAltitude={(d) => (d.isFeaturedPoint ? 0.04 : 0.014)}
        pointRadius={(d) => (d.isFeaturedPoint ? 0.48 : 0.24)}
        pointLabel={(d) => {
          const safeTitle = escapeHtml(d.titulo);
          const safeSede = escapeHtml(d.distritoOSede);
          const safePais = d.pais ? ` · ${escapeHtml(d.pais)}` : '';
          const safePts = Number(d.energiaTotal || 0);
          return `<div style="background:rgba(11,37,58,0.95);border:1.5px solid rgba(251,191,36,0.55);border-radius:12px;padding:8px 12px;color:#fffbeb;font-family:'Plus Jakarta Sans',sans-serif;font-size:12px;line-height:1.4;box-shadow:0 8px 24px rgba(0,0,0,0.45);">
            <strong style="color:#fbbf24;">${safeTitle}</strong><br/>
            <span style="color:#d9f2ec;font-size:11px;">${safeSede}${safePais} · ${safePts} pts</span>
          </div>`;
        }}
        onPointClick={(pt) => onSelectEvento?.(pt)}
        htmlElementsData={hotMarkers}
        htmlLat={(d) => Number(d.lat)}
        htmlLng={(d) => Number(d.lng)}
        htmlAltitude={0.055}
        htmlElement={(d) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'globe-pin';
          const shortTitle = String(d.distritoOSede || d.titulo || '').split(',')[0].slice(0, 22);
          const dot = document.createElement('span');
          dot.className = 'globe-pin-dot';
          if (Number(d.energiaTotal || 0) > 0 || d.fijadaEnPortada) {
            dot.style.background = '#ef4444';
            dot.style.boxShadow = '0 0 12px #ef4444';
          }
          const txt = document.createElement('span');
          txt.textContent = shortTitle;
          btn.appendChild(dot);
          btn.appendChild(txt);
          btn.onclick = (e) => {
            e.stopPropagation();
            onSelectRef.current?.(d);
          };
          return btn;
        }}
        labelsData={labelsActivas}
        labelLat={(d) => d.lat}
        labelLng={(d) => d.lng}
        labelText={(d) => d.text}
        labelSize={1.55}
        labelDotRadius={0.42}
        labelColor={() => '#fef08a'}
        labelAltitude={0.24}
        ringsData={ringsCombined}
        ringLat={(d) => d.lat}
        ringLng={(d) => d.lng}
        ringColor={() => ['#fbbf24', '#ef4444', '#22d3ee']}
        ringMaxRadius={14}
        ringPropagationSpeed={4.5}
        ringRepeatPeriod={650}
      />
    </div>
  );
}
