window.ExamApp = window.ExamApp || {};

(function () {
  const SOLID_SHAPES = [
    {
      id: 'pyramid_tri',
      group: 'Khối đa diện (Chóp – Lăng trụ – Hộp)',
      name: 'Hình chóp tam giác S.ABC',
      defaultVertices: 'S, A, B, C, H',
      defaultDims: { h: 'h', base: 'a', slant: '' },
      defaultYaw: 32,
      defaultPitch: 20,
      hasDiagonals: false
    },
    {
      id: 'pyramid_tri_sa',
      group: 'Khối đa diện (Chóp – Lăng trụ – Hộp)',
      name: 'Hình chóp tam giác S.ABC (SA ⊥ đáy)',
      defaultVertices: 'S, A, B, C',
      defaultDims: { h: 'h', base: 'a', slant: '' },
      defaultYaw: 18,
      defaultPitch: 18,
      hasDiagonals: false
    },
    {
      id: 'pyramid_quad',
      group: 'Khối đa diện (Chóp – Lăng trụ – Hộp)',
      name: 'Hình chóp tứ giác S.ABCD (đều / đáy tâm O)',
      defaultVertices: 'S, A, B, C, D, O',
      defaultDims: { h: 'h', base: 'a', slant: '' },
      defaultYaw: 24,
      defaultPitch: 20,
      hasDiagonals: true
    },
    {
      id: 'pyramid_quad_sa',
      group: 'Khối đa diện (Chóp – Lăng trụ – Hộp)',
      name: 'Hình chóp tứ giác S.ABCD (SA ⊥ đáy)',
      defaultVertices: 'S, A, B, C, D',
      defaultDims: { h: 'h', base: 'a', slant: '' },
      defaultYaw: 22,
      defaultPitch: 20,
      hasDiagonals: true
    },
    {
      id: 'frustum_quad',
      group: 'Khối đa diện (Chóp – Lăng trụ – Hộp)',
      name: "Hình chóp cụt tứ giác đều ABCD.A'B'C'D'",
      defaultVertices: "A, B, C, D, A', B', C', D', O, O'",
      defaultDims: { h: 'h', base: 'a', slant: 'b' },
      defaultYaw: 24,
      defaultPitch: 22,
      hasDiagonals: true
    },
    {
      id: 'prism_tri',
      group: 'Khối đa diện (Chóp – Lăng trụ – Hộp)',
      name: "Hình lăng trụ đứng tam giác ABC.A'B'C'",
      defaultVertices: "A, B, C, A', B', C'",
      defaultDims: { h: 'h', base: 'a', slant: '' },
      defaultYaw: 18,
      defaultPitch: 20,
      hasDiagonals: false
    },
    {
      id: 'prism_tri_oblique',
      group: 'Khối đa diện (Chóp – Lăng trụ – Hộp)',
      name: "Hình lăng trụ xiên tam giác ABC.A'B'C'",
      defaultVertices: "A, B, C, A', B', C', H",
      defaultDims: { h: 'h', base: 'a', slant: '' },
      defaultYaw: 18,
      defaultPitch: 20,
      hasDiagonals: false
    },
    {
      id: 'box',
      group: 'Khối đa diện (Chóp – Lăng trụ – Hộp)',
      name: "Hình hộp chữ nhật / Lập phương ABCD.A'B'C'D'",
      defaultVertices: "A, B, C, D, A', B', C', D'",
      defaultDims: { h: 'c', base: 'a', slant: 'b' },
      defaultYaw: 25,
      defaultPitch: 20,
      hasDiagonals: true
    },
    {
      id: 'cone',
      group: 'Khối tròn xoay (Nón – Trụ – Cầu)',
      name: 'Hình nón (đỉnh S, tâm đáy O)',
      defaultVertices: 'S, O, A, B',
      defaultDims: { h: 'h', base: 'r', slant: 'l' },
      defaultYaw: 0,
      defaultPitch: 18,
      hasDiagonals: true
    },
    {
      id: 'frustum_cone',
      group: 'Khối tròn xoay (Nón – Trụ – Cầu)',
      name: "Hình nón cụt (tâm O, O')",
      defaultVertices: "O, O', A, B, A', B'",
      defaultDims: { h: 'h', base: 'R', slant: 'l' },
      defaultYaw: 0,
      defaultPitch: 18,
      hasDiagonals: true
    },
    {
      id: 'cylinder',
      group: 'Khối tròn xoay (Nón – Trụ – Cầu)',
      name: "Hình trụ (hai tâm đáy O, O')",
      defaultVertices: "O, O', A, B, A', B'",
      defaultDims: { h: 'h', base: 'r', slant: '' },
      defaultYaw: 0,
      defaultPitch: 18,
      hasDiagonals: true
    },
    {
      id: 'sphere',
      group: 'Khối tròn xoay (Nón – Trụ – Cầu)',
      name: 'Hình cầu / Mặt cầu (tâm O)',
      defaultVertices: 'O, A, B',
      defaultDims: { h: '', base: 'R', slant: '' },
      defaultYaw: 0,
      defaultPitch: 18,
      hasDiagonals: true
    }
  ];

  function escXml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function parseVertexList(rawStr, defaultsStr) {
    const defArr = String(defaultsStr || '').split(/[\s,;]+/).filter(Boolean);
    const inpArr = String(rawStr || '').split(/[\s,;]+/).filter(Boolean);
    return defArr.map((d, i) => inpArr[i] || d);
  }

  function sub3(a, b) {
    return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
  }

  function add3(a, b) {
    return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
  }

  function scale3(a, k) {
    return { x: a.x * k, y: a.y * k, z: a.z * k };
  }

  function dot3(a, b) {
    return a.x * b.x + a.y * b.y + a.z * b.z;
  }

  function cross3(a, b) {
    return {
      x: a.y * b.z - a.z * b.y,
      y: a.z * b.x - a.x * b.z,
      z: a.x * b.y - a.y * b.x
    };
  }

  function norm3(a) {
    const L = Math.hypot(a.x, a.y, a.z) || 1;
    return { x: a.x / L, y: a.y / L, z: a.z / L };
  }

  function unitVec2(from, to) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len };
  }

  // Xoay quanh Oz góc yaw (deg), rồi nghiêng camera góc pitch (deg)
  function createProjector(yawDeg, pitchDeg) {
    const yaw = (yawDeg * Math.PI) / 180;
    const pitch = (pitchDeg * Math.PI) / 180;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);

    // Chuyển vector từ hệ 3D gốc sang hệ camera: X phải, Y xuống màn hình, depth hướng về mắt
    const toCam = (p) => {
      const x1 = p.x * cy - p.y * sy;
      const y1 = p.x * sy + p.y * cy;
      const scrX = x1;
      const scrY = -p.z * cp + y1 * sp;
      const depth = y1 * cp + p.z * sp;
      return { x: scrX, y: scrY, depth };
    };
    return { toCam, yaw, pitch, cp, sp };
  }

  function fitPointsToBox(rawMap, box) {
    const pts = Object.values(rawMap);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    pts.forEach(p => {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    });
    const spanX = Math.max(0.2, maxX - minX);
    const spanY = Math.max(0.2, maxY - minY);
    const availW = box.right - box.left;
    const availH = box.bottom - box.top;
    const scale = Math.min(availW / spanX, availH / spanY);
    const cxData = (minX + maxX) / 2;
    const cyData = (minY + maxY) / 2;
    const cxBox = (box.left + box.right) / 2;
    const cyBox = (box.top + box.bottom) / 2;

    const out = {};
    Object.keys(rawMap).forEach(k => {
      const p = rawMap[k];
      out[k] = {
        x: cxBox + (p.x - cxData) * scale,
        y: cyBox + (p.y - cyData) * scale,
        depth: p.depth
      };
    });
    return { pts2d: out, scale, cxBox, cyBox };
  }

  function buildPolyhedronSpec(shapeId, showHeight, showRightAngle, showDiagonals) {
    let pts3d = {};
    let faces = []; // mảng các khóa đỉnh
    let internalDashed = []; // các đường phụ nét đứt [u, v]
    let rightAngles = []; // { p, u, v }
    let labelKeys = []; // các đỉnh hiển thị tên theo thứ tự V[]
    let dimTargets = { h: null, base: null, slant: null };

    if (shapeId === 'pyramid_tri') {
      pts3d = {
        S: { x: 0.08, y: 0.02, z: 1.48 },
        A: { x: -1.15, y: 0.45, z: 0 },
        B: { x: 0.12, y: 1.02, z: 0 },
        C: { x: 1.12, y: -0.42, z: 0 },
        H: { x: 0.08, y: 0.02, z: 0 }
      };
      faces = [['A', 'B', 'C'], ['S', 'A', 'B'], ['S', 'B', 'C'], ['S', 'C', 'A']];
      labelKeys = ['S', 'A', 'B', 'C'];
      if (showHeight) {
        internalDashed.push(['S', 'H']);
        labelKeys.push('H');
        if (showRightAngle) rightAngles.push({ p: 'H', u: 'S', v: 'C' });
        dimTargets.h = ['S', 'H', -11, 2];
      }
      dimTargets.base = ['B', 'C', 10, 12];
      dimTargets.slant = ['S', 'C', 12, -2];
    } else if (shapeId === 'pyramid_tri_sa') {
      pts3d = {
        A: { x: -0.95, y: -0.35, z: 0 },
        B: { x: -0.05, y: 1.05, z: 0 },
        C: { x: 1.15, y: -0.25, z: 0 },
        S: { x: -0.95, y: -0.35, z: 1.5 }
      };
      faces = [['A', 'B', 'C'], ['S', 'A', 'B'], ['S', 'B', 'C'], ['S', 'C', 'A']];
      labelKeys = ['S', 'A', 'B', 'C'];
      if (showRightAngle) {
        rightAngles.push({ p: 'A', u: 'S', v: 'B' });
        rightAngles.push({ p: 'A', u: 'S', v: 'C' });
      }
      dimTargets.h = ['S', 'A', -12, 2];
      dimTargets.base = ['B', 'C', 10, 12];
      dimTargets.slant = ['S', 'C', 12, -2];
    } else if (shapeId === 'pyramid_quad') {
      pts3d = {
        A: { x: -1.05, y: -0.85, z: 0 },
        B: { x: -1.05, y: 0.85, z: 0 },
        C: { x: 1.05, y: 0.85, z: 0 },
        D: { x: 1.05, y: -0.85, z: 0 },
        O: { x: 0, y: 0, z: 0 },
        S: { x: 0, y: 0, z: 1.55 }
      };
      faces = [['A', 'B', 'C', 'D'], ['S', 'A', 'B'], ['S', 'B', 'C'], ['S', 'C', 'D'], ['S', 'D', 'A']];
      labelKeys = ['S', 'A', 'B', 'C', 'D'];
      if (showDiagonals || showHeight) {
        internalDashed.push(['A', 'C'], ['B', 'D']);
        labelKeys.push('O');
      }
      if (showHeight) {
        internalDashed.push(['S', 'O']);
        if (showRightAngle) rightAngles.push({ p: 'O', u: 'S', v: 'C' });
        dimTargets.h = ['S', 'O', -11, 0];
      }
      dimTargets.base = ['B', 'C', 0, 14];
      dimTargets.slant = ['S', 'D', 12, -2];
    } else if (shapeId === 'pyramid_quad_sa') {
      pts3d = {
        A: { x: -1.0, y: -0.82, z: 0 },
        B: { x: -1.0, y: 0.82, z: 0 },
        C: { x: 1.0, y: 0.82, z: 0 },
        D: { x: 1.0, y: -0.82, z: 0 },
        S: { x: -1.0, y: -0.82, z: 1.52 }
      };
      faces = [['A', 'B', 'C', 'D'], ['S', 'A', 'B'], ['S', 'B', 'C'], ['S', 'C', 'D'], ['S', 'D', 'A']];
      labelKeys = ['S', 'A', 'B', 'C', 'D'];
      if (showDiagonals) internalDashed.push(['A', 'C'], ['B', 'D']);
      if (showRightAngle) {
        rightAngles.push({ p: 'A', u: 'S', v: 'D' });
        rightAngles.push({ p: 'A', u: 'S', v: 'B' });
      }
      dimTargets.h = ['S', 'A', -12, 0];
      dimTargets.base = ['B', 'C', 0, 14];
      dimTargets.slant = ['S', 'C', 12, -2];
    } else if (shapeId === 'frustum_quad') {
      pts3d = {
        A: { x: -1.12, y: -0.88, z: 0 },
        B: { x: -1.12, y: 0.88, z: 0 },
        C: { x: 1.12, y: 0.88, z: 0 },
        D: { x: 1.12, y: -0.88, z: 0 },
        Ap: { x: -0.62, y: -0.5, z: 1.35 },
        Bp: { x: -0.62, y: 0.5, z: 1.35 },
        Cp: { x: 0.62, y: 0.5, z: 1.35 },
        Dp: { x: 0.62, y: -0.5, z: 1.35 },
        O: { x: 0, y: 0, z: 0 },
        Op: { x: 0, y: 0, z: 1.35 }
      };
      faces = [
        ['A', 'B', 'C', 'D'],
        ['Ap', 'Bp', 'Cp', 'Dp'],
        ['A', 'B', 'Bp', 'Ap'],
        ['B', 'C', 'Cp', 'Bp'],
        ['C', 'D', 'Dp', 'Cp'],
        ['D', 'A', 'Ap', 'Dp']
      ];
      labelKeys = ['A', 'B', 'C', 'D', 'Ap', 'Bp', 'Cp', 'Dp'];
      if (showDiagonals || showHeight) {
        internalDashed.push(['A', 'C'], ['B', 'D']);
      }
      if (showHeight) {
        internalDashed.push(['Op', 'O']);
        labelKeys.push('O', 'Op');
        if (showRightAngle) rightAngles.push({ p: 'O', u: 'Op', v: 'C' });
        dimTargets.h = ['Op', 'O', -11, 0];
      }
      dimTargets.base = ['B', 'C', 0, 14];
      dimTargets.slant = ['Bp', 'Cp', 0, -6];
    } else if (shapeId === 'prism_tri') {
      pts3d = {
        A: { x: -1.0, y: -0.5, z: 0 },
        B: { x: 0.1, y: 1.0, z: 0 },
        C: { x: 1.05, y: -0.45, z: 0 },
        Ap: { x: -1.0, y: -0.5, z: 1.48 },
        Bp: { x: 0.1, y: 1.0, z: 1.48 },
        Cp: { x: 1.05, y: -0.45, z: 1.48 }
      };
      faces = [
        ['A', 'B', 'C'],
        ['Ap', 'Bp', 'Cp'],
        ['A', 'B', 'Bp', 'Ap'],
        ['B', 'C', 'Cp', 'Bp'],
        ['C', 'A', 'Ap', 'Cp']
      ];
      labelKeys = ['A', 'B', 'C', 'Ap', 'Bp', 'Cp'];
      if (showRightAngle) {
        rightAngles.push({ p: 'A', u: 'Ap', v: 'B' });
        rightAngles.push({ p: 'B', u: 'Bp', v: 'C' });
      }
      dimTargets.h = ['A', 'Ap', -12, 0];
      dimTargets.base = ['B', 'C', 10, 12];
    } else if (shapeId === 'prism_tri_oblique') {
      pts3d = {
        A: { x: -1.15, y: -0.45, z: 0 },
        B: { x: -0.05, y: 0.98, z: 0 },
        C: { x: 0.95, y: -0.4, z: 0 },
        Ap: { x: -0.5, y: -0.45, z: 1.48 },
        Bp: { x: 0.6, y: 0.98, z: 1.48 },
        Cp: { x: 1.6, y: -0.4, z: 1.48 },
        H: { x: -0.5, y: -0.45, z: 0 }
      };
      faces = [
        ['A', 'B', 'C'],
        ['Ap', 'Bp', 'Cp'],
        ['A', 'B', 'Bp', 'Ap'],
        ['B', 'C', 'Cp', 'Bp'],
        ['C', 'A', 'Ap', 'Cp']
      ];
      labelKeys = ['A', 'B', 'C', 'Ap', 'Bp', 'Cp'];
      if (showHeight) {
        internalDashed.push(['Ap', 'H']);
        labelKeys.push('H');
        if (showRightAngle) rightAngles.push({ p: 'H', u: 'Ap', v: 'C' });
        dimTargets.h = ['Ap', 'H', -11, 2];
      }
      dimTargets.base = ['B', 'C', 10, 12];
      dimTargets.slant = ['A', 'Ap', -12, 0];
    } else if (shapeId === 'box') {
      pts3d = {
        A: { x: -1.05, y: -0.78, z: 0 },
        B: { x: -1.05, y: 0.78, z: 0 },
        C: { x: 1.05, y: 0.78, z: 0 },
        D: { x: 1.05, y: -0.78, z: 0 },
        Ap: { x: -1.05, y: -0.78, z: 1.32 },
        Bp: { x: -1.05, y: 0.78, z: 1.32 },
        Cp: { x: 1.05, y: 0.78, z: 1.32 },
        Dp: { x: 1.05, y: -0.78, z: 1.32 }
      };
      faces = [
        ['A', 'B', 'C', 'D'],
        ['Ap', 'Bp', 'Cp', 'Dp'],
        ['A', 'B', 'Bp', 'Ap'],
        ['B', 'C', 'Cp', 'Bp'],
        ['C', 'D', 'Dp', 'Cp'],
        ['D', 'A', 'Ap', 'Dp']
      ];
      labelKeys = ['A', 'B', 'C', 'D', 'Ap', 'Bp', 'Cp', 'Dp'];
      if (showDiagonals) internalDashed.push(['A', 'Cp'], ['A', 'C']);
      if (showRightAngle) rightAngles.push({ p: 'B', u: 'Bp', v: 'C' });
      dimTargets.base = ['B', 'C', 0, 14];
      dimTargets.slant = ['C', 'D', 12, 6];
      dimTargets.h = ['C', 'Cp', 12, 0];
    }

    return { pts3d, faces, internalDashed, rightAngles, labelKeys, dimTargets };
  }

  function buildSolidGeometrySvg(opts) {
    const o = opts || {};
    const shapeId = o.shape || 'pyramid_quad';
    const spec = SOLID_SHAPES.find(s => s.id === shapeId) || SOLID_SHAPES[2];
    const V = parseVertexList(o.vertices, spec.defaultVertices);

    const yawDeg = Number.isFinite(Number(o.yaw)) ? Number(o.yaw) : spec.defaultYaw;
    const pitchDeg = Number.isFinite(Number(o.pitch)) ? Number(o.pitch) : spec.defaultPitch;
    const showHeight = o.showHeight !== false;
    const showRightAngle = o.showRightAngle !== false;
    const showDiagonals = o.showDiagonals !== false;
    const dimH = String(o.dimH || '').trim();
    const dimBase = String(o.dimBase || '').trim();
    const dimSlant = String(o.dimSlant || '').trim();
    const caption = String(o.caption || '').trim();

    const width = 340;
    const height = caption ? 284 : 264;
    const box = { left: 42, right: width - 42, top: 30, bottom: (caption ? height - 42 : height - 26) };
    const proj = createProjector(yawDeg, pitchDeg);
    const els = [];

    const solidLine2 = (P, Q, sw = 1.75, color = '#0f172a') => {
      els.push(`<line x1="${P.x.toFixed(1)}" y1="${P.y.toFixed(1)}" x2="${Q.x.toFixed(1)}" y2="${Q.y.toFixed(1)}" stroke="${color}" stroke-width="${sw}" stroke-linecap="round"/>`);
    };
    const dashedLine2 = (P, Q, sw = 1.45, color = '#334155') => {
      els.push(`<line x1="${P.x.toFixed(1)}" y1="${P.y.toFixed(1)}" x2="${Q.x.toFixed(1)}" y2="${Q.y.toFixed(1)}" stroke="${color}" stroke-width="${sw}" stroke-dasharray="5,4" stroke-linecap="round"/>`);
    };
    const vertexDot = (P, r = 2.4, color = '#0f172a') => {
      els.push(`<circle cx="${P.x.toFixed(1)}" cy="${P.y.toFixed(1)}" r="${r}" fill="${color}"/>`);
    };
    const mathLabel = (text, x, y, anchor = 'middle', color = '#0f172a', size = 14) => {
      if (!text) return;
      els.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-family="Times New Roman, serif" font-size="${size}" font-style="italic" font-weight="600" text-anchor="${anchor}" fill="${color}">${escXml(text)}</text>`);
    };
    const midLabel = (P, Q, text, dx = 0, dy = -6, color = '#1d4ed8') => {
      if (!text) return;
      const mx = (P.x + Q.x) / 2 + dx;
      const my = (P.y + Q.y) / 2 + dy;
      mathLabel(text, mx, my, 'middle', color, 13.5);
    };
    const rightAngle2D = (P, U, V2, size = 10) => {
      const u = unitVec2(P, U);
      const v = unitVec2(P, V2);
      const P1 = { x: P.x + u.x * size, y: P.y + u.y * size };
      const P2 = { x: P1.x + v.x * size, y: P1.y + v.y * size };
      const P3 = { x: P.x + v.x * size, y: P.y + v.y * size };
      els.push(`<polyline points="${P1.x.toFixed(1)},${P1.y.toFixed(1)} ${P2.x.toFixed(1)},${P2.y.toFixed(1)} ${P3.x.toFixed(1)},${P3.y.toFixed(1)}" fill="none" stroke="#1e293b" stroke-width="1.2"/>`);
    };
    const rightAngle3D = (P3, U3, V3, len3d = 0.2, mapProj) => {
      const u = scale3(norm3(sub3(U3, P3)), len3d);
      const v = scale3(norm3(sub3(V3, P3)), len3d);
      const q1 = mapProj(add3(P3, u));
      const q2 = mapProj(add3(add3(P3, u), v));
      const q3 = mapProj(add3(P3, v));
      els.push(`<polyline points="${q1.x.toFixed(1)},${q1.y.toFixed(1)} ${q2.x.toFixed(1)},${q2.y.toFixed(1)} ${q3.x.toFixed(1)},${q3.y.toFixed(1)}" fill="none" stroke="#1e293b" stroke-width="1.2"/>`);
    };

    const isPolyhedron = !['cone', 'frustum_cone', 'cylinder', 'sphere'].includes(shapeId);

    if (isPolyhedron) {
      const poly = buildPolyhedronSpec(shapeId, showHeight, showRightAngle, showDiagonals);
      const keys = Object.keys(poly.pts3d);
      const solidCenter3d = keys.reduce(
        (acc, k) => ({ x: acc.x + poly.pts3d[k].x / keys.length, y: acc.y + poly.pts3d[k].y / keys.length, z: acc.z + poly.pts3d[k].z / keys.length }),
        { x: 0, y: 0, z: 0 }
      );

      // Chiếu toàn bộ đỉnh & vừa khung
      const rawCam = {};
      keys.forEach(k => { rawCam[k] = proj.toCam(poly.pts3d[k]); });
      const { pts2d, scale, cxBox, cyBox } = fitPointsToBox(rawCam, box);

      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      Object.values(rawCam).forEach(p => {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      });
      const cxData = (minX + maxX) / 2;
      const cyData = (minY + maxY) / 2;
      const project3dTo2d = (p3) => {
        const c = proj.toCam(p3);
        return { x: cxBox + (c.x - cxData) * scale, y: cyBox + (c.y - cyData) * scale };
      };

      // Xác định mặt thấy (normal hướng ra ngoài & hướng về camera)
      const faceVisible = poly.faces.map(f => {
        const p0 = poly.pts3d[f[0]];
        const p1 = poly.pts3d[f[1]];
        const p2 = poly.pts3d[f[2]];
        let n3 = norm3(cross3(sub3(p1, p0), sub3(p2, p0)));
        const faceCtr = f.reduce(
          (acc, k) => ({ x: acc.x + poly.pts3d[k].x / f.length, y: acc.y + poly.pts3d[k].y / f.length, z: acc.z + poly.pts3d[k].z / f.length }),
          { x: 0, y: 0, z: 0 }
        );
        if (dot3(n3, sub3(faceCtr, solidCenter3d)) < 0) {
          n3 = scale3(n3, -1);
        }
        const camN = proj.toCam(n3);
        return camN.depth > 1e-5;
      });

      // Gom cạnh kề từ các mặt để tự động quyết định nét liền / nét đứt
      const edgeMap = new Map();
      poly.faces.forEach((f, fIdx) => {
        for (let i = 0; i < f.length; i++) {
          const u = f[i];
          const v = f[(i + 1) % f.length];
          const eKey = u < v ? `${u}|${v}` : `${v}|${u}`;
          if (!edgeMap.has(eKey)) edgeMap.set(eKey, { u, v, visible: false });
          if (faceVisible[fIdx]) edgeMap.get(eKey).visible = true;
        }
      });

      const hiddenEdges = [];
      const visibleEdges = [];
      edgeMap.forEach(e => {
        if (e.visible) visibleEdges.push(e);
        else hiddenEdges.push(e);
      });

      // Vẽ nét đứt trước (cạnh khuất + đường phụ), sau đó ký hiệu vuông góc, rồi nét liền
      hiddenEdges.forEach(e => dashedLine2(pts2d[e.u], pts2d[e.v]));
      poly.internalDashed.forEach(([u, v]) => {
        if (pts2d[u] && pts2d[v]) dashedLine2(pts2d[u], pts2d[v]);
      });
      poly.rightAngles.forEach(ra => {
        if (poly.pts3d[ra.p] && poly.pts3d[ra.u] && poly.pts3d[ra.v]) {
          rightAngle3D(poly.pts3d[ra.p], poly.pts3d[ra.u], poly.pts3d[ra.v], 0.22, project3dTo2d);
        }
      });
      visibleEdges.forEach(e => solidLine2(pts2d[e.u], pts2d[e.v]));

      // Điểm & nhãn đỉnh tự động đẩy ra ngoài tâm chiếu
      const ctr2 = project3dTo2d(solidCenter3d);
      poly.labelKeys.forEach((k, idx) => {
        const P = pts2d[k];
        if (!P) return;
        vertexDot(P);
        const dir = unitVec2(ctr2, P);
        const isInternal = (k === 'O' || k === 'Op' || k === 'H');
        const dist = isInternal ? 13 : 14;
        const dx = isInternal ? 8 : dir.x * dist;
        const dy = isInternal ? 12 : dir.y * dist + 4;
        const anchor = Math.abs(dx) < 4 ? 'middle' : (dx > 0 ? 'start' : 'end');
        mathLabel(V[idx] || k, P.x + dx, P.y + dy, anchor);
      });

      if (dimH && poly.dimTargets.h) {
        const [u, v, dx, dy] = poly.dimTargets.h;
        if (pts2d[u] && pts2d[v]) midLabel(pts2d[u], pts2d[v], dimH, dx, dy);
      }
      if (dimBase && poly.dimTargets.base) {
        const [u, v, dx, dy] = poly.dimTargets.base;
        if (pts2d[u] && pts2d[v]) midLabel(pts2d[u], pts2d[v], dimBase, dx, dy);
      }
      if (dimSlant && poly.dimTargets.slant) {
        const [u, v, dx, dy] = poly.dimTargets.slant;
        if (pts2d[u] && pts2d[v]) midLabel(pts2d[u], pts2d[v], dimSlant, dx, dy);
      }
    } else if (shapeId === 'sphere') {
      const O = { x: cxOf(box), y: cyOf(box) };
      const R = 92;
      els.push(`<circle cx="${O.x}" cy="${O.y}" r="${R}" fill="none" stroke="#0f172a" stroke-width="1.8"/>`);

      // Xoay vòng tròn lớn xích đạo theo góc pitch
      const N = 72;
      const ring = [];
      for (let i = 0; i <= N; i++) {
        const t = (i / N) * Math.PI * 2;
        const c = proj.toCam({ x: Math.cos(t), y: Math.sin(t), z: 0 });
        ring.push({ x: O.x + c.x * R, y: O.y + c.y * R, depth: c.depth });
      }
      for (let i = 0; i < N; i++) {
        const midDepth = (ring[i].depth + ring[i + 1].depth) / 2;
        if (midDepth >= 0) solidLine2(ring[i], ring[i + 1], 1.55);
        else dashedLine2(ring[i], ring[i + 1], 1.35);
      }

      const A = { x: O.x + proj.toCam({ x: -1, y: 0, z: 0 }).x * R, y: O.y + proj.toCam({ x: -1, y: 0, z: 0 }).y * R };
      const B = { x: O.x + proj.toCam({ x: 1, y: 0, z: 0 }).x * R, y: O.y + proj.toCam({ x: 1, y: 0, z: 0 }).y * R };
      if (showDiagonals) dashedLine2(A, B);
      else dashedLine2(O, B);

      vertexDot(O); vertexDot(A); vertexDot(B);
      mathLabel(V[0], O.x - 6, O.y - 9, 'end');
      const dA = unitVec2(O, A);
      const dB = unitVec2(O, B);
      mathLabel(V[1], A.x + dA.x * 13, A.y + dA.y * 13 + 4, dA.x >= 0 ? 'start' : 'end');
      mathLabel(V[2], B.x + dB.x * 13, B.y + dB.y * 13 + 4, dB.x >= 0 ? 'start' : 'end');
      midLabel(O, B, dimBase || 'R', 0, -7);
    } else {
      // Hình nón, Hình nón cụt, Hình trụ chiếu 3D chuẩn & tự chia cung thấy / khuất
      const H = shapeId === 'frustum_cone' ? 1.4 : 1.52;
      const R1 = shapeId === 'cylinder' ? 0.92 : 1.08;
      const R2 = shapeId === 'frustum_cone' ? 0.58 : (shapeId === 'cylinder' ? 0.92 : 0);
      const zBot = -H / 2;
      const zTop = H / 2;

      const rawAnchors = {
        O: proj.toCam({ x: 0, y: 0, z: zBot }),
        B_L: proj.toCam({ x: -R1, y: 0, z: zBot }),
        B_R: proj.toCam({ x: R1, y: 0, z: zBot }),
        B_F: proj.toCam({ x: 0, y: R1, z: zBot }),
        B_K: proj.toCam({ x: 0, y: -R1, z: zBot }),
        T_C: proj.toCam({ x: 0, y: 0, z: zTop }),
        T_L: proj.toCam({ x: -R2, y: 0, z: zTop }),
        T_R: proj.toCam({ x: R2, y: 0, z: zTop }),
        T_F: proj.toCam({ x: 0, y: R2, z: zTop }),
        T_K: proj.toCam({ x: 0, y: -R2, z: zTop })
      };
      const { scale, cxBox, cyBox } = fitPointsToBox(rawAnchors, box);
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      Object.values(rawAnchors).forEach(p => {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      });
      const cxData = (minX + maxX) / 2;
      const cyData = (minY + maxY) / 2;
      const p3to2 = (p3) => {
        const c = proj.toCam(p3);
        return { x: cxBox + (c.x - cxData) * scale, y: cyBox + (c.y - cyData) * scale, depth: c.depth };
      };

      const slopeAng = Math.atan2(R1 - R2, H);
      const cosSl = Math.cos(slopeAng);
      const sinSl = Math.sin(slopeAng);
      const sideNormalDepth = (t) => {
        const n3 = { x: Math.cos(t) * cosSl, y: Math.sin(t) * cosSl, z: sinSl };
        return proj.toCam(n3).depth;
      };
      const topVisible = proj.sp > 1e-4;
      const botVisible = -proj.sp > 1e-4;

      const N = 84;
      const emitCircle = (radius, zVal, capVisible) => {
        const pts = [];
        for (let i = 0; i <= N; i++) {
          const t = (i / N) * Math.PI * 2;
          pts.push(p3to2({ x: radius * Math.cos(t), y: radius * Math.sin(t), z: zVal }));
        }
        for (let i = 0; i < N; i++) {
          const midT = ((i + 0.5) / N) * Math.PI * 2;
          const isVis = capVisible || sideNormalDepth(midT) > 1e-5;
          if (isVis) solidLine2(pts[i], pts[i + 1], 1.7);
          else dashedLine2(pts[i], pts[i + 1], 1.4);
        }
      };

      // Tìm chính xác 2 góc biên đường sinh (nơi sideNormalDepth(t) đổi dấu)
      const silAngles = [];
      let prevD = sideNormalDepth(0);
      for (let i = 1; i <= N; i++) {
        const t1 = ((i - 1) / N) * Math.PI * 2;
        const t2 = (i / N) * Math.PI * 2;
        const curD = sideNormalDepth(t2);
        if ((prevD <= 0 && curD > 0) || (prevD >= 0 && curD < 0)) {
          const frac = Math.abs(prevD) / (Math.abs(prevD) + Math.abs(curD) || 1);
          silAngles.push(t1 + (t2 - t1) * frac);
        }
        prevD = curD;
      }

      emitCircle(R1, zBot, botVisible);
      if (R2 > 0) emitCircle(R2, zTop, topVisible);

      const O = p3to2({ x: 0, y: 0, z: zBot });
      const TopCtr = p3to2({ x: 0, y: 0, z: zTop });

      // Vẽ 2 đường sinh biên ngoài
      const silPairs = (silAngles.length >= 2 ? silAngles.slice(0, 2) : [-proj.yaw, Math.PI - proj.yaw]);
      silPairs.forEach(ang => {
        const Pbot = p3to2({ x: R1 * Math.cos(ang), y: R1 * Math.sin(ang), z: zBot });
        const Ptop = R2 > 0
          ? p3to2({ x: R2 * Math.cos(ang), y: R2 * Math.sin(ang), z: zTop })
          : TopCtr;
        solidLine2(Ptop, Pbot, 1.75);
      });

      // Chọn 2 điểm A, B trên mặt cắt nằm ngang theo màn hình để đặt nhãn A, B chuẩn SGK
      const radAngA = Math.PI - proj.yaw;
      const radAngB = -proj.yaw;
      const A = p3to2({ x: R1 * Math.cos(radAngA), y: R1 * Math.sin(radAngA), z: zBot });
      const B = p3to2({ x: R1 * Math.cos(radAngB), y: R1 * Math.sin(radAngB), z: zBot });

      if (showDiagonals) dashedLine2(A, B);
      else dashedLine2(O, B);

      if (showHeight) {
        dashedLine2(TopCtr, O);
        if (showRightAngle) rightAngle2D(O, TopCtr, B, 10);
        midLabel(TopCtr, O, dimH, -11, 0);
      }

      if (shapeId === 'cone') {
        [TopCtr, O, A, B].forEach(p => vertexDot(p));
        const topDir = unitVec2(O, TopCtr);
        mathLabel(V[0], TopCtr.x + topDir.x * 13, TopCtr.y + topDir.y * 13 + 3);
        mathLabel(V[1], O.x - 10, O.y + 15, 'end');
        mathLabel(V[2], A.x - 10, A.y + 4, 'end');
        mathLabel(V[3], B.x + 10, B.y + 4, 'start');
        midLabel(O, B, dimBase, 0, -6);
        midLabel(TopCtr, B, dimSlant, 11, -4);
      } else {
        const Ap = p3to2({ x: R2 * Math.cos(radAngA), y: R2 * Math.sin(radAngA), z: zTop });
        const Bp = p3to2({ x: R2 * Math.cos(radAngB), y: R2 * Math.sin(radAngB), z: zTop });
        if (showDiagonals) {
          if (topVisible || sideNormalDepth(radAngA) > 0) solidLine2(Ap, Bp, 1.45);
          else dashedLine2(Ap, Bp, 1.35);
        }
        [O, TopCtr, A, B, Ap, Bp].forEach(p => vertexDot(p));
        mathLabel(V[0], O.x - 10, O.y + 15, 'end');
        mathLabel(V[1], TopCtr.x - 10, TopCtr.y - 4, 'end');
        mathLabel(V[2], A.x - 10, A.y + 4, 'end');
        mathLabel(V[3], B.x + 10, B.y + 4, 'start');
        mathLabel(V[4], Ap.x - 10, Ap.y - 2, 'end');
        mathLabel(V[5], Bp.x + 10, Bp.y - 2, 'start');
        midLabel(O, B, dimBase, 0, -6);
        if (dimSlant) midLabel(B, Bp, dimSlant, 12, -2);
      }
    }

    if (caption) {
      els.push(`<text x="${width / 2}" y="${height - 10}" font-family="Times New Roman, serif" font-size="13" font-style="italic" text-anchor="middle" fill="#1e293b">${escXml(caption)}</text>`);
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" data-kind="solid" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#ffffff"/>
  ${els.join('\n  ')}
</svg>`;
  }

  function cxOf(box) { return (box.left + box.right) / 2; }
  function cyOf(box) { return (box.top + box.bottom) / 2; }

  ExamApp.SolidBuilder = {
    SOLID_SHAPES,
    buildSolidGeometrySvg
  };
})();
