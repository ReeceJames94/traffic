// Engine วาดแผนภาพจำลองทิศทางรถชน + ภาพเคลื่อนไหว (ตรงตามคู่มือ 162 กรณี & กฎจราจรชิดซ้ายของไทย)
// ViewBox: 260 x 155
// รหัสสี: แดง (#dc2626) = คันที่ 1 (ฝ่ายผิด) | น้ำเงิน (#2563eb) = คันที่ 2 (ฝ่ายถูก) | เขียว (#16a34a) = ประมาทร่วม | เทา (#64748b) = คันที่ 3/รถประกอบ

(function () {
    const COLORS = {
        red: { fill: '#dc2626', stroke: '#991b1b' },
        blue: { fill: '#2563eb', stroke: '#1e40af' },
        green: { fill: '#16a34a', stroke: '#166534' },
        gray: { fill: '#64748b', stroke: '#334155' }
    };

    function getColors(c) {
        if (c.fault === 'joint') return { c1: COLORS.green, c2: COLORS.green, c3: COLORS.gray };
        return { c1: COLORS.red, c2: COLORS.blue, c3: COLORS.gray };
    }

    function lerp(a, b, t) { return a + (b - a) * t; }
    function lerpAngle(a, b, t) {
        let diff = ((b - a + 540) % 360) - 180;
        return a + diff * t;
    }

    function evalPath(pts, t) {
        if (!pts || pts.length === 0) return { x: 130, y: 78, a: 0 };
        if (pts.length === 1) return pts[0];
        const cl = Math.max(0, Math.min(1, t));
        if (pts.length === 2) {
            return { x: lerp(pts[0].x, pts[1].x, cl), y: lerp(pts[0].y, pts[1].y, cl), a: lerpAngle(pts[0].a, pts[1].a, cl) };
        }
        if (cl < 0.5) {
            const u = cl * 2;
            return { x: lerp(pts[0].x, pts[1].x, u), y: lerp(pts[0].y, pts[1].y, u), a: lerpAngle(pts[0].a, pts[1].a, u) };
        }
        const u = (cl - 0.5) * 2;
        return { x: lerp(pts[1].x, pts[2].x, u), y: lerp(pts[1].y, pts[2].y, u), a: lerpAngle(pts[1].a, pts[2].a, u) };
    }

    // วาดเส้นประแสดงทิศทางเคลื่อนที่ + หัวลูกศรปลายทาง
    function drawTrail(pts, colorHex) {
        if (!pts || pts.length < 2) return '';
        const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
        const last = pts[pts.length - 1];
        const prev = pts[pts.length - 2];
        const ang = Math.atan2(last.y - prev.y, last.x - prev.x) * 180 / Math.PI;
        return `<path d="${d}" fill="none" stroke="${colorHex}" stroke-width="1.6" stroke-dasharray="3.5,2.5" opacity="0.65"/>
                <polygon points="-4,-2.6 2,0 -4,2.6" fill="${colorHex}" opacity="0.7" transform="translate(${last.x.toFixed(1)},${last.y.toFixed(1)}) rotate(${ang.toFixed(1)})"/>`;
    }

    // วาดลูกศรพื้นทาง: straight, left, right, straight_right, straight_left
    function pavementArrow(x, y, rotDeg, kind = 'straight') {
        let path = '';
        if (kind === 'straight') {
            path = `<path d="M0,9 L0,-6 M-3.5,-3 L0,-8 L3.5,-3" fill="none" stroke="#334155" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
        } else if (kind === 'right') {
            path = `<path d="M-2,9 L-2,0 Q-2,-4 2,-4 L6,-4 M3,-7 L7,-4 L3,-1" fill="none" stroke="#334155" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
        } else if (kind === 'left') {
            path = `<path d="M2,9 L2,0 Q2,-4 -2,-4 L-6,-4 M-3,-7 L-7,-4 L-3,-1" fill="none" stroke="#334155" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
        } else if (kind === 'straight_right') {
            path = `<path d="M-1.5,9 L-1.5,-6 M-4.5,-3 L-1.5,-8 L1.5,-3 M-1.5,1 Q-1.5,-3 2.5,-3 L6,-3 M3.5,-5.5 L7,-3 L3.5,-0.5" fill="none" stroke="#334155" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
        } else if (kind === 'straight_left') {
            path = `<path d="M1.5,9 L1.5,-6 M-1.5,-3 L1.5,-8 L4.5,-3 M1.5,1 Q1.5,-3 -2.5,-3 L-6,-3 M-3.5,-5.5 L-7,-3 L-3.5,-0.5" fill="none" stroke="#334155" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
        }
        return `<g transform="translate(${x},${y}) rotate(${rotDeg})" opacity="0.85">${path}</g>`;
    }

    function laneArrow(x, y, ang) {
        return `<g transform="translate(${x},${y}) rotate(${ang})">
            <path d="M-7,-2.2 L1.5,-2.2 L1.5,-4.8 L8,0 L1.5,4.8 L1.5,2.2 L-7,2.2 Z" fill="rgba(71,85,105,0.28)" stroke="#475569" stroke-width="0.9"/>
        </g>`;
    }

    function drawVehicle(v, color, t, blinkOn) {
        const pos = evalPath(v.pts, t);
        const type = v.type || 'car';
        let body = '';

        if (type === 'moto' || type === 'bike') {
            body = `
                <rect x="-13" y="-3.8" width="26" height="7.6" rx="3.8" fill="${color.fill}" stroke="${color.stroke}" stroke-width="1.3"/>
                <line x1="7" y1="-6.5" x2="7" y2="6.5" stroke="${color.stroke}" stroke-width="2" stroke-linecap="round"/>
                <circle cx="9" cy="0" r="2.2" fill="#fef08a"/>
                ${type === 'bike' ? `<line x1="-10" y1="0" x2="7" y2="0" stroke="#fff" stroke-width="1.2"/>` : ''}
            `;
        } else if (type === 'bus') {
            body = `
                <rect x="-27" y="-9.5" width="54" height="19" rx="3" fill="${color.fill}" stroke="${color.stroke}" stroke-width="1.5"/>
                <rect x="-23" y="-7" width="42" height="14" rx="2" fill="rgba(255,255,255,0.22)"/>
                <rect x="20" y="-7.5" width="5" height="15" rx="1" fill="rgba(255,255,255,0.65)"/>
            `;
        } else if (type === 'truck') {
            body = `
                <rect x="-26" y="-9.5" width="36" height="19" rx="2" fill="${color.fill}" stroke="${color.stroke}" stroke-width="1.5"/>
                <rect x="10" y="-8.5" width="14" height="17" rx="3" fill="${color.fill}" stroke="${color.stroke}" stroke-width="1.5"/>
                <rect x="18" y="-6" width="4.5" height="12" rx="1" fill="rgba(255,255,255,0.6)"/>
            `;
        } else if (type === 'trailer') {
            body = `
                <rect x="-32" y="-9" width="36" height="18" rx="2" fill="${color.fill}" stroke="${color.stroke}" stroke-width="1.5"/>
                <rect x="4" y="-2.5" width="5" height="5" fill="#334155"/>
                <rect x="9" y="-8.5" width="18" height="17" rx="3" fill="${color.fill}" stroke="${color.stroke}" stroke-width="1.5"/>
                <rect x="20" y="-6" width="5" height="12" rx="1" fill="rgba(255,255,255,0.6)"/>
            `;
        } else if (type === 'person') {
            return `<g transform="translate(${pos.x.toFixed(1)},${pos.y.toFixed(1)})">
                <circle cx="0" cy="-3" r="4.5" fill="${color.fill}" stroke="#fff" stroke-width="1.2"/>
                <path d="M-5,7 C-5,2 5,2 5,7 Z" fill="${color.fill}" stroke="#fff" stroke-width="1"/>
                <circle cx="8" cy="-8" r="6" fill="#0f172a" stroke="#fff" stroke-width="1"/>
                <text x="8" y="-5" text-anchor="middle" font-size="8.5" font-weight="800" fill="#fff">${v.label || ''}</text>
            </g>`;
        } else if (type === 'cow') {
            return `<g transform="translate(${pos.x.toFixed(1)},${pos.y.toFixed(1)})">
                <rect x="-12" y="-7" width="24" height="14" rx="5" fill="#b45309" stroke="#78350f" stroke-width="1.3"/>
                <text x="0" y="3" text-anchor="middle" font-size="8" font-weight="700" fill="#fff">สัตว์ ${v.label || ''}</text>
            </g>`;
        } else {
            body = `
                <rect x="-17" y="-8.5" width="34" height="17" rx="4" fill="${color.fill}" stroke="${color.stroke}" stroke-width="1.5"/>
                <rect x="-11" y="-6" width="20" height="12" rx="2" fill="rgba(255,255,255,0.28)"/>
                <rect x="6.5" y="-6.2" width="4.5" height="12.4" rx="1" fill="rgba(255,255,255,0.72)"/>
                <circle cx="16" cy="-5.8" r="1.3" fill="#fef9c3"/>
                <circle cx="16" cy="5.8" r="1.3" fill="#fef9c3"/>
            `;
        }

        if (v.openDoor) {
            const openAmt = Math.min(1, Math.max(0.25, t * 1.4));
            body += `<line x1="2" y1="-8.5" x2="${2 + openAmt * 7}" y2="${-8.5 - openAmt * 9}" stroke="${color.stroke}" stroke-width="2.6" stroke-linecap="round"/>`;
        }

        const sigColor = blinkOn ? '#facc15' : '#92400e';
        if (v.signal === 'left' || v.signal === 'hazard') {
            body += `<circle cx="14" cy="-8.2" r="2.5" fill="${sigColor}" stroke="#713f12" stroke-width="0.6"/>
                     <circle cx="-14" cy="-8.2" r="2.5" fill="${sigColor}" stroke="#713f12" stroke-width="0.6"/>`;
        }
        if (v.signal === 'right' || v.signal === 'hazard') {
            body += `<circle cx="14" cy="8.2" r="2.5" fill="${sigColor}" stroke="#713f12" stroke-width="0.6"/>
                     <circle cx="-14" cy="8.2" r="2.5" fill="${sigColor}" stroke="#713f12" stroke-width="0.6"/>`;
        }
        if (v.brake) {
            body += `<rect x="-17.5" y="-7" width="2" height="4.2" fill="#ff2a2a"/><rect x="-17.5" y="2.8" width="2" height="4.2" fill="#ff2a2a"/>`;
        }
        if (v.headlight) {
            body += `<polygon points="17,-6 44,-14 44,14 17,6" fill="rgba(254,249,195,0.24)"/>`;
        }

        const badge = v.label ? `
            <g transform="translate(${pos.x.toFixed(1)},${pos.y.toFixed(1)})">
                <circle cx="0" cy="0" r="6.6" fill="#0f172a" stroke="#ffffff" stroke-width="1.2"/>
                <text x="0" y="3" text-anchor="middle" font-size="8.8" font-weight="800" fill="#ffffff">${v.label}</text>
            </g>` : '';

        return `<g transform="translate(${pos.x.toFixed(1)},${pos.y.toFixed(1)}) rotate(${pos.a.toFixed(1)})">${body}</g>${badge}`;
    }

    function crashBurst(x, y, t) {
        if (t < 0.78) return '';
        const scale = Math.min(1.2, 0.55 + (t - 0.78) * 3.0);
        return `<g transform="translate(${x},${y}) scale(${scale.toFixed(2)})">
            <circle cx="0" cy="0" r="11.5" fill="rgba(239,68,68,0.25)"/>
            <polygon points="0,-9.5 2.6,-3.2 9,-5 4.2,0 9,5 2.6,3.2 0,9.5 -2.6,3.2 -9,5 -4.2,0 -9,-5 -2.6,-3.2" fill="#facc15" stroke="#ea580c" stroke-width="1.2"/>
        </g>`;
    }

    function stopSign(x, y) {
        return `<g transform="translate(${x},${y})">
            <polygon points="-7,-11 7,-11 11,-7 11,7 7,11 -7,11 -11,7 -11,-7" fill="#dc2626" stroke="#fff" stroke-width="1.2"/>
            <text x="0" y="3" text-anchor="middle" font-size="7" font-weight="800" fill="#fff">หยุด</text>
        </g>`;
    }

    function callout(x, y, text, color = '#0f172a', bg = '#fef3c7', border = '#f59e0b') {
        const w = Math.max(46, text.length * 5.0 + 12);
        return `<g transform="translate(${x},${y})">
            <rect x="${-w / 2}" y="-8.5" width="${w}" height="17" rx="3.5" fill="${bg}" stroke="${border}" stroke-width="1"/>
            <text x="0" y="3" text-anchor="middle" font-size="7.6" font-weight="700" fill="${color}">${text}</text>
        </g>`;
    }

    function renderRoad(roadType, opts = {}) {
        const isNight = roadType === 'nightShoulder' || roadType === 'nightLane';
        const road = isNight ? '#1e293b' : '#f8fafc';
        const curb = isNight ? '#334155' : '#cbd5e1';
        const line = isNight ? '#94a3b8' : '#334155';

        // สี่แยก 2 เลน หรือ หลายเลน + ลูกศรเลี้ยวซ้าย/ตรง/ขวาตาม PDF จริง
        if (roadType === 'cross4' || roadType === 'cross4Multi' || roadType === 'cross4TurnArrows' || roadType === 'cross4Lights') {
            const leftX = roadType === 'cross4TurnArrows' || roadType === 'cross4Multi' ? 68 : 78;
            const rightX = 186;
            const topY = 34, botY = 121;
            let svg = `<rect x="0" y="0" width="260" height="155" fill="${curb}"/>`;
            svg += `<rect x="${leftX}" y="0" width="${rightX - leftX}" height="155" fill="${road}"/>`;
            svg += `<rect x="0" y="${topY}" width="260" height="${botY - topY}" fill="${road}"/>`;

            // เส้นแบ่งฝั่งถนน (LHT)
            const vertMid = roadType === 'cross4TurnArrows' || roadType === 'cross4Multi' ? 156 : 132;
            svg += `<line x1="${vertMid}" y1="0" x2="${vertMid}" y2="${topY}" stroke="#f59e0b" stroke-width="1.8" stroke-dasharray="5,4"/>`;
            svg += `<line x1="${vertMid}" y1="${botY}" x2="${vertMid}" y2="155" stroke="#f59e0b" stroke-width="1.8" stroke-dasharray="5,4"/>`;
            svg += `<line x1="0" y1="77.5" x2="${leftX}" y2="77.5" stroke="#f59e0b" stroke-width="1.8" stroke-dasharray="5,4"/>`;
            svg += `<line x1="${rightX}" y1="77.5" x2="260" y2="77.5" stroke="#f59e0b" stroke-width="1.8" stroke-dasharray="5,4"/>`;

            // กรณี 3 เลนขาขึ้น + ลูกศรพื้นทาง (Cases 36-39, 44-46, 148-151, 156-157)
            if (roadType === 'cross4TurnArrows') {
                svg += `<line x1="97" y1="${botY}" x2="97" y2="155" stroke="${line}" stroke-width="1.1" stroke-dasharray="4,3"/>`;
                svg += `<line x1="126" y1="${botY}" x2="126" y2="155" stroke="${line}" stroke-width="1.1" stroke-dasharray="4,3"/>`;
                // ลูกศรพื้นทางตรง (ซ้าย), ตรง (กลาง), ตรง/เลี้ยวขวา หรือ เลี้ยวขวา (ขวา)
                svg += pavementArrow(82, 138, 0, opts.l1 || 'straight');
                svg += pavementArrow(111, 138, 0, opts.l2 || 'straight');
                svg += pavementArrow(141, 138, 0, opts.l3 || 'right');
                svg += pavementArrow(171, 17, 180, 'straight');
                svg += pavementArrow(24, 55, 90, 'straight');
                svg += pavementArrow(232, 99, -90, 'straight');
            } else if (roadType === 'cross4Multi') {
                svg += `<line x1="97" y1="${botY}" x2="97" y2="155" stroke="${line}" stroke-width="1.1" stroke-dasharray="4,3"/>`;
                svg += `<line x1="126" y1="${botY}" x2="126" y2="155" stroke="${line}" stroke-width="1.1" stroke-dasharray="4,3"/>`;
                svg += `<line x1="0" y1="50" x2="${leftX}" y2="50" stroke="${line}" stroke-width="1.1" stroke-dasharray="4,3"/>`;
                svg += `<line x1="0" y1="64" x2="${leftX}" y2="64" stroke="${line}" stroke-width="1.1" stroke-dasharray="4,3"/>`;
                svg += pavementArrow(82, 138, 0, 'straight');
                svg += pavementArrow(111, 138, 0, 'straight');
                svg += pavementArrow(141, 138, 0, 'straight_right');
                svg += pavementArrow(171, 17, 180, 'straight');
                svg += laneArrow(22, 42, 0) + laneArrow(22, 57, 0) + laneArrow(22, 71, 0);
                svg += laneArrow(232, 99, 180);
            } else {
                // 4 แยก 2 เลนปกติ พร้อมลูกศรพื้นทางทั้ง 4 ทิศ (รวมถึงลูกศรซ้าย/ขวาหากกำหนดใน opts)
                svg += pavementArrow(104, 138, 0, opts.botArrow || 'straight');
                svg += pavementArrow(159, 17, 180, opts.topArrow || 'straight');
                svg += pavementArrow(26, 55, 90, opts.leftArrow || 'straight');
                svg += pavementArrow(232, 99, -90, opts.rightArrow || 'straight');
                // เส้นแบ่งเลนสำหรับกรณี 41/42 ที่เป็น 2 เลนขาเข้า
                if (opts.extraBottomSplit) {
                    svg += `<line x1="104" y1="${botY}" x2="104" y2="155" stroke="${line}" stroke-width="1.1" stroke-dasharray="4,3"/>`;
                }
            }

            // ขอบทาง
            svg += `<path d="M0,${topY} L${leftX},${topY} L${leftX},0 M${rightX},0 L${rightX},${topY} L260,${topY} M0,${botY} L${leftX},${botY} L${leftX},155 M${rightX},155 L${rightX},${botY} L260,${botY}" fill="none" stroke="${line}" stroke-width="1.8"/>`;

            if (roadType === 'cross4Lights') {
                svg += `<rect x="58" y="16" width="10" height="10" rx="2" fill="#dc2626"/><text x="54" y="24" text-anchor="end" font-size="8" font-weight="700" fill="#dc2626">ไฟแดง</text>`;
                svg += `<rect x="192" y="16" width="10" height="10" rx="2" fill="#16a34a"/><text x="206" y="24" font-size="8" font-weight="700" fill="#15803d">ไฟเขียว</text>`;
            }
            if (opts.stopRight) svg += stopSign(202, 108);
            if (opts.stopBottom) svg += stopSign(116, 136);
            return svg;
        }

        // สามแยกทางเอก-ทางโท (ซอยด้านขวา หรือ ซอยด้านซ้ายสำหรับกรณีที่ 51)
        if (roadType === 'tJunc' || roadType === 'tJuncLeft' || roadType === 'tJuncNoStop') {
            const isLeftMinor = roadType === 'tJuncLeft';
            let svg = `<rect x="0" y="0" width="260" height="155" fill="${curb}"/>`;
            svg += `<rect x="78" y="0" width="104" height="155" fill="${road}"/>`;
            if (isLeftMinor) {
                svg += `<rect x="0" y="34" width="130" height="87" fill="${road}"/>`;
                svg += `<line x1="130" y1="0" x2="130" y2="155" stroke="#f59e0b" stroke-width="1.6" stroke-dasharray="6,4"/>`;
                svg += `<line x1="0" y1="77.5" x2="78" y2="77.5" stroke="#f59e0b" stroke-width="1.6" stroke-dasharray="5,4"/>`;
                svg += `<path d="M182,0 L182,155 M0,34 L78,34 L78,0 M0,121 L78,121 L78,155" fill="none" stroke="${line}" stroke-width="1.8"/>`;
                svg += pavementArrow(104, 138, 0, 'straight') + pavementArrow(156, 17, 180, 'straight') + pavementArrow(26, 56, 90, 'left');
                svg += stopSign(62, 66);
            } else {
                svg += `<rect x="130" y="34" width="130" height="87" fill="${road}"/>`;
                svg += `<line x1="130" y1="0" x2="130" y2="155" stroke="#f59e0b" stroke-width="1.6" stroke-dasharray="6,4"/>`;
                svg += `<line x1="182" y1="77.5" x2="260" y2="77.5" stroke="#f59e0b" stroke-width="1.6" stroke-dasharray="5,4"/>`;
                svg += `<path d="M78,0 L78,155 M182,0 L182,34 L260,34 M182,155 L182,121 L260,121" fill="none" stroke="${line}" stroke-width="1.8"/>`;
                svg += pavementArrow(104, 138, 0, opts.botArrow || 'straight');
                svg += pavementArrow(156, 17, 180, opts.topArrow || 'straight');
                svg += pavementArrow(232, 99, -90, opts.minorArrow || 'left');
                if (roadType !== 'tJuncNoStop') svg += stopSign(198, 109);
            }
            return svg;
        }

        if (roadType === 'yJunc') {
            let svg = `<rect x="0" y="0" width="260" height="155" fill="${curb}"/>`;
            svg += `<path d="M90,155 L90,92 L0,18 L0,0 L48,0 L130,66 L212,0 L260,0 L260,18 L170,92 L170,155 Z" fill="${road}"/>`;
            svg += `<path d="M90,155 L90,92 L0,18 M48,0 L130,66 L212,0 M260,18 L170,92 L170,155" fill="none" stroke="${line}" stroke-width="1.8"/>`;
            svg += `<line x1="130" y1="155" x2="130" y2="82" stroke="#f59e0b" stroke-width="1.6" stroke-dasharray="5,4"/>`;
            svg += `<line x1="130" y1="82" x2="22" y2="0" stroke="#f59e0b" stroke-width="1.6" stroke-dasharray="5,4"/>`;
            svg += `<line x1="130" y1="82" x2="238" y2="0" stroke="#f59e0b" stroke-width="1.6" stroke-dasharray="5,4"/>`;
            svg += pavementArrow(110, 138, 0, opts.botArrow || 'straight');
            svg += pavementArrow(150, 138, 180, 'straight');
            svg += pavementArrow(52, 22, -40, 'straight');
            svg += pavementArrow(216, 20, -140, opts.minorArrow || 'right');
            svg += stopSign(222, 46);
            return svg;
        }

        if (roadType === 'roundabout') {
            let svg = `<rect x="0" y="0" width="260" height="155" fill="${curb}"/>`;
            svg += `<rect x="92" y="0" width="76" height="155" fill="${road}"/>`;
            svg += `<rect x="0" y="42" width="260" height="71" fill="${road}"/>`;
            svg += `<circle cx="130" cy="77.5" r="58" fill="${road}" stroke="${line}" stroke-width="1.8"/>`;
            svg += `<circle cx="130" cy="77.5" r="38" fill="none" stroke="#64748b" stroke-width="1.3" stroke-dasharray="5,4"/>`;
            svg += `<circle cx="130" cy="77.5" r="19" fill="#bae6fd" stroke="#0284c7" stroke-width="2"/>`;
            svg += `<text x="130" y="80" text-anchor="middle" font-size="8" font-weight="800" fill="#0369a1">วงเวียน</text>`;
            svg += pavementArrow(24, 58, 90, 'straight') + pavementArrow(24, 96, -90, 'straight');
            svg += pavementArrow(236, 58, 90, 'straight') + pavementArrow(236, 96, -90, 'straight');
            // ลูกศรเดินรถวนตามเข็มนาฬิกาในวงเวียน (LHT)
            svg += `<path d="M98,66 A32,32 0 0,1 122,46" fill="none" stroke="#0284c7" stroke-width="1.5" stroke-dasharray="3,2"/>`;
            svg += `<polygon points="-3,-2.5 3,0 -3,2.5" fill="#0284c7" transform="translate(122,46) rotate(-18)"/>`;
            svg += `<path d="M160,68 A32,32 0 0,1 150,104" fill="none" stroke="#0284c7" stroke-width="1.5" stroke-dasharray="3,2"/>`;
            svg += `<polygon points="-3,-2.5 3,0 -3,2.5" fill="#0284c7" transform="translate(150,104) rotate(130)"/>`;
            svg += `<path d="M108,104 A32,32 0 0,1 98,84" fill="none" stroke="#0284c7" stroke-width="1.5" stroke-dasharray="3,2"/>`;
            return svg;
        }

        if (roadType === 'bridgeUp' || roadType === 'bridgeDown') {
            let svg = `<rect x="0" y="0" width="260" height="155" fill="#f1f5f9"/>`;
            if (roadType === 'bridgeUp') {
                svg += `<polygon points="0,126 260,36 260,155 0,155" fill="#cbd5e1"/>`;
                svg += `<line x1="0" y1="126" x2="260" y2="36" stroke="#334155" stroke-width="2.5"/>`;
                svg += callout(65, 134, 'ทางขึ้นสะพาน (ลาดชัน)', '#1e293b', '#e2e8f0', '#64748b');
            } else {
                svg += `<polygon points="0,36 260,126 260,155 0,155" fill="#cbd5e1"/>`;
                svg += `<line x1="0" y1="36" x2="260" y2="126" stroke="#334155" stroke-width="2.5"/>`;
                svg += callout(65, 134, 'ทางลงสะพาน', '#1e293b', '#e2e8f0', '#64748b');
            }
            return svg;
        }

        if (roadType === 'parking' || roadType === 'parkingRamp') {
            let svg = `<rect x="0" y="0" width="260" height="155" fill="${road}"/>`;
            svg += `<line x1="0" y1="40" x2="260" y2="40" stroke="${line}" stroke-width="1.5"/>`;
            svg += `<line x1="0" y1="115" x2="260" y2="115" stroke="${line}" stroke-width="1.5"/>`;
            for (let x = 28; x <= 232; x += 38) {
                svg += `<line x1="${x}" y1="0" x2="${x}" y2="40" stroke="#64748b" stroke-width="1.2"/>`;
                svg += `<line x1="${x}" y1="115" x2="${x}" y2="155" stroke="#64748b" stroke-width="1.2"/>`;
            }
            svg += laneArrow(232, 78, 180);
            if (roadType === 'parkingRamp') {
                svg += callout(52, 136, 'ทางลง', '#0f172a', '#e2e8f0', '#64748b') + callout(130, 136, 'ทางขึ้น', '#0f172a', '#e2e8f0', '#64748b');
            }
            return svg;
        }

        if (roadType === 'uturn') {
            let svg = `<rect x="0" y="0" width="260" height="155" fill="${road}"/>`;
            svg += `<line x1="0" y1="14" x2="260" y2="14" stroke="${line}" stroke-width="1.8"/>`;
            svg += `<line x1="0" y1="43" x2="260" y2="43" stroke="${line}" stroke-width="1.2" stroke-dasharray="6,5"/>`;
            svg += `<line x1="0" y1="112" x2="260" y2="112" stroke="${line}" stroke-width="1.2" stroke-dasharray="6,5"/>`;
            svg += `<line x1="0" y1="141" x2="260" y2="141" stroke="${line}" stroke-width="1.8"/>`;
            svg += `<rect x="0" y="72" width="84" height="11" fill="#94a3b8" stroke="#475569" stroke-width="1.2"/>`;
            svg += `<rect x="166" y="72" width="94" height="11" fill="#94a3b8" stroke="#475569" stroke-width="1.2"/>`;
            svg += laneArrow(24, 28, 0) + laneArrow(24, 58, 0);
            svg += laneArrow(236, 97, 180) + laneArrow(236, 127, 180);
            svg += `<path d="M100,58 C122,58 122,97 100,97" fill="none" stroke="#475569" stroke-width="1.3" stroke-dasharray="3,2"/>`;
            return svg;
        }

        if (roadType === 'narrow') {
            let svg = `<rect x="0" y="0" width="260" height="155" fill="${road}"/>`;
            svg += `<path d="M0,16 L120,16 L260,46 M0,139 L260,139" fill="none" stroke="${line}" stroke-width="1.8"/>`;
            svg += `<line x1="0" y1="77" x2="180" y2="77" stroke="${line}" stroke-width="1.3" stroke-dasharray="7,5"/>`;
            svg += laneArrow(24, 46, 0) + laneArrow(24, 108, 0);
            svg += callout(215, 22, 'ทางแคบลง', '#92400e', '#fef3c7', '#d97706');
            return svg;
        }

        if (roadType === 'detour') {
            let svg = `<rect x="0" y="0" width="260" height="155" fill="${road}"/>`;
            svg += `<line x1="0" y1="16" x2="260" y2="16" stroke="${line}" stroke-width="1.8"/>`;
            svg += `<line x1="0" y1="77" x2="260" y2="77" stroke="${line}" stroke-width="1.3" stroke-dasharray="7,5"/>`;
            svg += `<line x1="0" y1="139" x2="260" y2="139" stroke="${line}" stroke-width="1.8"/>`;
            svg += `<rect x="148" y="22" width="96" height="44" rx="4" fill="#fde68a" stroke="#d97706" stroke-width="1.4"/>`;
            svg += `<text x="196" y="47" text-anchor="middle" font-size="8.5" font-weight="800" fill="#92400e">เขตก่อสร้าง/ทางปิด</text>`;
            svg += laneArrow(24, 46, 0) + laneArrow(24, 108, 0);
            return svg;
        }

        if (roadType === 'busLane' || roadType === 'busLaneSoi') {
            let svg = `<rect x="0" y="0" width="260" height="155" fill="${road}"/>`;
            svg += `<rect x="0" y="16" width="260" height="38" fill="rgba(254,240,138,0.4)"/>`;
            svg += `<line x1="0" y1="16" x2="260" y2="16" stroke="${line}" stroke-width="1.8"/>`;
            svg += `<line x1="0" y1="54" x2="260" y2="54" stroke="#d97706" stroke-width="1.8" stroke-dasharray="8,4"/>`;
            svg += `<line x1="0" y1="100" x2="260" y2="100" stroke="${line}" stroke-width="1.3" stroke-dasharray="7,5"/>`;
            svg += `<line x1="0" y1="139" x2="260" y2="139" stroke="${line}" stroke-width="1.8"/>`;
            svg += `<text x="220" y="38" text-anchor="middle" font-size="8.5" font-weight="800" fill="#b45309">BUS LANE</text>`;
            svg += laneArrow(24, 35, 0) + laneArrow(24, 77, 0) + laneArrow(24, 120, 0);
            if (roadType === 'busLaneSoi') {
                svg += `<rect x="135" y="0" width="44" height="18" fill="${road}"/>`;
                svg += `<line x1="135" y1="0" x2="135" y2="16" stroke="${line}" stroke-width="1.8"/>`;
                svg += `<line x1="179" y1="0" x2="179" y2="16" stroke="${line}" stroke-width="1.8"/>`;
                svg += `<text x="157" y="11" text-anchor="middle" font-size="8" font-weight="800" fill="#334155">ซอย</text>`;
            }
            return svg;
        }

        if (roadType === 'unopened') {
            let svg = `<rect x="0" y="0" width="260" height="155" fill="${road}"/>`;
            svg += `<rect x="0" y="16" width="260" height="54" fill="rgba(253,230,138,0.28)"/>`;
            svg += `<rect x="0" y="70" width="260" height="12" fill="#cbd5e1" stroke="#64748b"/>`;
            svg += `<line x1="0" y1="16" x2="260" y2="16" stroke="${line}" stroke-width="1.8"/>`;
            svg += `<line x1="0" y1="139" x2="260" y2="139" stroke="${line}" stroke-width="1.8"/>`;
            svg += `<rect x="8" y="18" width="6" height="48" fill="#0f172a"/>`;
            svg += callout(65, 29, 'ทางที่ยังไม่เปิดใช้', '#92400e', '#fef3c7', '#d97706');
            svg += laneArrow(24, 110, 0);
            return svg;
        }

        const hasShoulder = roadType === 'oneWayShoulder' || roadType === 'twoWayShoulder' || roadType === 'nightShoulder' || roadType === 'nightLane';
        const isTwoWay = roadType === 'twoWay2' || roadType === 'twoWayShoulder' || roadType === 'nightShoulder' || roadType === 'nightLane';
        let svg = `<rect x="0" y="0" width="260" height="155" fill="${road}"/>`;
        if (hasShoulder) {
            svg += `<rect x="0" y="14" width="260" height="24" fill="${isNight ? '#334155' : '#e2e8f0'}" opacity="0.75"/>`;
            svg += `<line x1="0" y1="14" x2="260" y2="14" stroke="${line}" stroke-width="1.5"/>`;
            svg += `<line x1="0" y1="38" x2="260" y2="38" stroke="${line}" stroke-width="1.6"/>`;
            svg += `<text x="228" y="29" text-anchor="middle" font-size="8.5" font-weight="700" fill="${isNight ? '#e2e8f0' : '#475569'}">ไหล่ทาง</text>`;
            svg += `<line x1="0" y1="88" x2="260" y2="88" stroke="${isTwoWay ? '#f59e0b' : line}" stroke-width="1.6" stroke-dasharray="8,5"/>`;
            svg += `<line x1="0" y1="140" x2="260" y2="140" stroke="${line}" stroke-width="1.8"/>`;
            svg += laneArrow(24, 62, 0);
            svg += laneArrow(isTwoWay ? 236 : 24, 114, isTwoWay ? 180 : 0);
        } else {
            svg += `<line x1="0" y1="16" x2="260" y2="16" stroke="${line}" stroke-width="1.8"/>`;
            svg += `<line x1="0" y1="77.5" x2="260" y2="77.5" stroke="${isTwoWay ? '#f59e0b' : line}" stroke-width="1.6" stroke-dasharray="8,5"/>`;
            svg += `<line x1="0" y1="139" x2="260" y2="139" stroke="${line}" stroke-width="1.8"/>`;
            svg += laneArrow(24, 47, 0);
            svg += laneArrow(isTwoWay ? 236 : 24, 108, isTwoWay ? 180 : 0);
        }
        return svg;
    }

    function buildSpec(c) {
        const s = c.scene || '';
        const id = c.id;
        const spec = (road, v1, v2, crash, extra = {}) => ({
            road, roadOpts: extra.roadOpts || {}, crash,
            vehicles: [v1, v2, ...(extra.v3 ? [extra.v3] : [])],
            labels: extra.labels || []
        });

        // 1-19: หมวดรถวิ่งตามกัน
        if (c.cat === 'same_dir') {
            if (s === 'same_spin_front') return spec('straight2',
                { label: '1', type: 'car', brake: true, pts: [{ x: 35, y: 47, a: 0 }, { x: 120, y: 47, a: 0 }] },
                { label: '2', type: 'car', pts: [{ x: 125, y: 47, a: 12 }, { x: 158, y: 49, a: 76 }] },
                { x: 139, y: 48 }, { labels: [{ x: 195, y: 27, text: 'คัน 2 หมุนขวางก่อน' }] }
            );
            if (s === 'same_spin_into') return spec('straight2',
                { label: '1', type: 'car', pts: [{ x: 75, y: 40, a: 10 }, { x: 142, y: 92, a: 78 }] },
                { label: '2', type: 'car', pts: [{ x: 75, y: 108, a: 0 }, { x: 142, y: 108, a: 0 }] },
                { x: 142, y: 100 }
            );
            if (s === 'same_three_spin') return spec('twoWay2',
                { label: '1', type: 'car', pts: [{ x: 118, y: 40, a: 15 }, { x: 132, y: 74, a: 70 }] },
                { label: '2', type: 'car', pts: [{ x: 40, y: 47, a: 0 }, { x: 110, y: 52, a: 0 }] },
                { x: 120, y: 60 }, { v3: { label: '3', type: 'car', pts: [{ x: 220, y: 108, a: 180 }, { x: 155, y: 96, a: 180 }] } }
            );
            if (s === 'same_chain_push') return spec('straight2',
                { label: '1', type: 'car', pts: [{ x: 30, y: 47, a: 0 }, { x: 96, y: 47, a: 0 }] },
                { label: '2', type: 'car', brake: true, pts: [{ x: 136, y: 47, a: 0 }, { x: 152, y: 47, a: 0 }] },
                { x: 116, y: 47 }, { v3: { label: '3', type: 'car', brake: true, pts: [{ x: 192, y: 47, a: 0 }, { x: 194, y: 47, a: 0 }] } }
            );
            if (s === 'same_chain_follow') return spec('straight2',
                { label: '1', type: 'car', pts: [{ x: 82, y: 47, a: 0 }, { x: 130, y: 47, a: 0 }] },
                { label: '2', type: 'car', brake: true, pts: [{ x: 170, y: 47, a: 0 }, { x: 170, y: 47, a: 0 }] },
                { x: 150, y: 47 }, { v3: { label: '3', type: 'car', pts: [{ x: 26, y: 47, a: 0 }, { x: 90, y: 47, a: 0 }] } }
            );
            if (s === 'same_bus_exit') return spec('straight2',
                { label: '1', type: 'bus', signal: 'right', pts: [{ x: 96, y: 36, a: 0 }, { x: 138, y: 66, a: 20 }] },
                { label: '2', type: 'car', pts: [{ x: 55, y: 98, a: 0 }, { x: 140, y: 94, a: 0 }] },
                { x: 140, y: 82 }, { labels: [{ x: 135, y: 24, text: 'BUS STOP', bg: '#fee2e2', border: '#dc2626', color: '#991b1b' }] }
            );
            if (s === 'same_merge_narrow' || s === 'same_narrow_squeeze') return spec('narrow',
                { label: '1', type: 'car', signal: 'right', pts: [{ x: 55, y: 44, a: 0 }, { x: 148, y: 74, a: 18 }] },
                { label: '2', type: 'car', pts: [{ x: 55, y: 102, a: 0 }, { x: 150, y: 100, a: 0 }] },
                { x: 150, y: 87 }
            );
            if (s === 'same_shoulder_overtake' || s === 'same_shoulder_cut') return spec('oneWayShoulder',
                { label: '1', type: 'car', pts: [{ x: 45, y: 26, a: 0 }, { x: 142, y: 36, a: 15 }] },
                { label: '2', type: 'car', pts: [{ x: 55, y: 58, a: 0 }, { x: 145, y: 56, a: 0 }] },
                { x: 144, y: 46 }
            );
            if (s === 'same_turn_left_shoulder') return spec('oneWayShoulder',
                { label: '1', type: 'car', pts: [{ x: 40, y: 26, a: 0 }, { x: 145, y: 26, a: 0 }] },
                { label: '2', type: 'car', signal: 'left', pts: [{ x: 60, y: 58, a: 0 }, { x: 132, y: 38, a: -35 }] },
                { x: 140, y: 30 }, { labels: [{ x: 148, y: 84, text: 'เปิดไฟเลี้ยวซ้าย' }] }
            );
            if (s === 'same_shoulder_wrongway') return spec('oneWayShoulder',
                { label: '1', type: 'car', pts: [{ x: 225, y: 26, a: 180 }, { x: 154, y: 28, a: 180 }] },
                { label: '2', type: 'car', pts: [{ x: 55, y: 52, a: 0 }, { x: 118, y: 36, a: -18 }] },
                { x: 136, y: 32 }, { labels: [{ x: 195, y: 12, text: 'ขับย้อนศรไหล่ทาง', bg: '#fee2e2', border: '#dc2626', color: '#991b1b' }] }
            );
            if (s === 'same_detour') return spec('detour',
                { label: '1', type: 'car', signal: 'right', pts: [{ x: 55, y: 46, a: 0 }, { x: 126, y: 80, a: 24 }] },
                { label: '2', type: 'car', pts: [{ x: 50, y: 108, a: 0 }, { x: 132, y: 104, a: 0 }] },
                { x: 130, y: 92 }, { v3: { label: '3', type: 'car', pts: [{ x: 96, y: 46, a: 0 }, { x: 115, y: 46, a: 0 }] } }
            );
            if (s === 'same_overtake_right') return spec('uturn',
                { label: '1', type: 'car', pts: [{ x: 55, y: 60, a: 0 }, { x: 130, y: 56, a: -15 }] },
                { label: '2', type: 'car', pts: [{ x: 65, y: 34, a: 0 }, { x: 135, y: 42, a: 0 }] },
                { x: 134, y: 49 }
            );
            if (s === 'same_both_merge') return spec('straight2',
                { label: '1', type: 'car', signal: 'right', pts: [{ x: 50, y: 44, a: 0 }, { x: 140, y: 68, a: 18 }] },
                { label: '2', type: 'car', signal: 'left', pts: [{ x: 50, y: 110, a: 0 }, { x: 140, y: 88, a: -18 }] },
                { x: 140, y: 78 }
            );
            if (s === 'same_squeeze_line' || s === 'same_straddle') return spec('straight2',
                { label: '1', type: 'car', pts: [{ x: 45, y: 74, a: 0 }, { x: 142, y: 72, a: 0 }] },
                { label: '2', type: 'car', pts: [{ x: 65, y: 92, a: 0 }, { x: 142, y: 90, a: 0 }] },
                { x: 142, y: 81 }
            );
            const startY1 = id === 8 ? 108 : 50;
            const endY1 = id === 8 ? 72 : 84;
            const ang1 = id === 8 ? -20 : 20;
            const y2 = id === 8 ? 50 : 104;
            return spec('straight2',
                { label: '1', type: 'car', signal: id === 8 ? 'left' : 'right', pts: [{ x: 48, y: startY1, a: 0 }, { x: 140, y: endY1, a: ang1 }] },
                { label: '2', type: 'car', pts: [{ x: 58, y: y2, a: 0 }, { x: 142, y: y2, a: 0 }] },
                { x: 141, y: (endY1 + y2) / 2 }
            );
        }

        // 20-26: หมวดรถวิ่งสวนทาง
        if (c.cat === 'opposite') {
            if (s === 'opp_obstacle') return spec('twoWay2',
                { label: '1', type: 'car', signal: 'right', pts: [{ x: 35, y: 48, a: 0 }, { x: 96, y: 88, a: 18 }, { x: 142, y: 96, a: 0 }] },
                { label: '2', type: 'car', pts: [{ x: 225, y: 108, a: 180 }, { x: 178, y: 106, a: 180 }] },
                { x: 160, y: 101 }, { labels: [{ x: 94, y: 29, text: 'กองวัสดุ', bg: '#e2e8f0', border: '#475569' }] }
            );
            if (s === 'opp_narrow_truck') return spec('twoWay2',
                { label: '1', type: 'car', pts: [{ x: 42, y: 58, a: 0 }, { x: 112, y: 68, a: 0 }] },
                { label: '2', type: 'truck', pts: [{ x: 220, y: 96, a: 180 }, { x: 158, y: 90, a: 180 }] },
                { x: 132, y: 78 }, { labels: [{ x: 130, y: 25, text: 'ทางเดินรถแคบ' }] }
            );
            if (s === 'opp_swerve_right') return spec('twoWay2',
                { label: '1', type: 'car', pts: [{ x: 52, y: 48, a: 0 }, { x: 110, y: 92, a: 16 }, { x: 150, y: 60, a: -18 }] },
                { label: '2', type: 'car', pts: [{ x: 220, y: 108, a: 180 }, { x: 182, y: 72, a: -155 }] },
                { x: 166, y: 66 }, { labels: [{ x: 196, y: 30, text: 'หักหลบขวา' }] }
            );
            if (s === 'opp_shoulder_impact') return spec('twoWayShoulder',
                { label: '1', type: 'car', pts: [{ x: 55, y: 104, a: 0 }, { x: 120, y: 64, a: -24 }] },
                { label: '2', type: 'car', pts: [{ x: 220, y: 114, a: 180 }, { x: 150, y: 92, a: 180 }] },
                { x: 135, y: 78 }
            );
            const y1 = s === 'opp_overtake_headon' ? 96 : 82;
            return spec('twoWay2',
                { label: '1', type: 'car', pts: [{ x: 40, y: 48, a: 0 }, { x: 114, y: y1, a: 14 }] },
                { label: '2', type: 'car', pts: [{ x: 225, y: 108, a: 180 }, { x: 152, y: 106, a: 180 }] },
                { x: 133, y: (y1 + 106) / 2 }
            );
        }

        // 27-31: หมวดการกลับรถ
        if (c.cat === 'uturn') {
            if (s === 'uturn_rear_waiting') return spec('uturn',
                { label: '1', type: 'car', pts: [{ x: 28, y: 58, a: 0 }, { x: 102, y: 58, a: 0 }] },
                { label: '2', type: 'car', signal: 'right', brake: true, pts: [{ x: 138, y: 60, a: 28 }, { x: 138, y: 60, a: 28 }] },
                { x: 120, y: 59 }, { labels: [{ x: 185, y: 58, text: 'จอดรอกลับรถ' }] }
            );
            if (s === 'uturn_done_rearend') return spec('uturn',
                { label: '1', type: 'car', pts: [{ x: 230, y: 98, a: 180 }, { x: 126, y: 98, a: 180 }] },
                { label: '2', type: 'car', pts: [{ x: 118, y: 62, a: 110 }, { x: 86, y: 98, a: 180 }] },
                { x: 106, y: 98 }
            );
            if (s === 'uturn_squeeze') return spec('uturn',
                { label: '1', type: 'car', signal: 'right', pts: [{ x: 75, y: 34, a: 0 }, { x: 116, y: 78, a: 72 }] },
                { label: '2', type: 'car', signal: 'right', pts: [{ x: 82, y: 58, a: 0 }, { x: 134, y: 74, a: 72 }] },
                { x: 125, y: 76 }
            );
            return spec('uturn',
                { label: '1', type: 'car', signal: 'right', pts: [{ x: 96, y: 56, a: 18 }, { x: 125, y: 92, a: 112 }] },
                { label: '2', type: 'car', pts: [{ x: 230, y: 98, a: 180 }, { x: 155, y: 98, a: 180 }] },
                { x: 139, y: 96 }
            );
        }

        // 32-46: หมวดทางร่วมทางแยก (สี่แยก) — ตรวจสอบและแก้ตรง PDF ทุกกรณี!
        if (c.cat === 'crossroad') {
            // Case 32: 1 ลงจากด้านบนมาทีหลัง ชนกับ 2 ที่กำลังผ่านแยก (→)
            if (s === 'cross_not_same_time') return spec('cross4',
                { label: '1', type: 'car', pts: [{ x: 159, y: 12, a: 90 }, { x: 159, y: 46, a: 90 }] },
                { label: '2', type: 'car', pts: [{ x: 40, y: 55, a: 0 }, { x: 150, y: 55, a: 0 }] },
                { x: 156, y: 52 }, { labels: [{ x: 130, y: 17, text: 'ถึงไม่พร้อมกัน (2 เข้าก่อน)' }] }
            );
            // Case 33: ม.71(2) เข้าพร้อมกัน — 2 ขึ้น (↑) อยู่ทางซ้ายของ 1 ที่มาจากขวา (←) => 2 ถูก / 1 ผิด!
            if (s === 'cross_same_time_left') return spec('cross4',
                { label: '1', type: 'car', pts: [{ x: 222, y: 99, a: 180 }, { x: 130, y: 99, a: 180 }] },
                { label: '2', type: 'car', pts: [{ x: 104, y: 140, a: -90 }, { x: 104, y: 96, a: -90 }] },
                { x: 116, y: 98 }, { labels: [{ x: 130, y: 17, text: 'พร้อมกัน (ให้รถทางซ้ายไปก่อน)' }] }
            );
            // Case 34: 1 เลี้ยวซ้าย (← เข้า↑) ชน 2 ทางตรง (↑)
            if (s === 'cross_left_straight') return spec('cross4',
                { label: '1', type: 'car', signal: 'left', pts: [{ x: 38, y: 55, a: 0 }, { x: 96, y: 44, a: -50 }] },
                { label: '2', type: 'car', pts: [{ x: 104, y: 136, a: -90 }, { x: 108, y: 56, a: -90 }] },
                { x: 102, y: 50 }, { roadOpts: { leftArrow: 'left', botArrow: 'straight' } }
            );
            // Case 35: 1 เลี้ยวขวา (← เข้า ขึ้น↑) ชน 2 ทางตรง (→)
            if (s === 'cross_right_straight') return spec('cross4',
                { label: '1', type: 'car', signal: 'right', pts: [{ x: 215, y: 99, a: 180 }, { x: 142, y: 74, a: -135 }] },
                { label: '2', type: 'car', pts: [{ x: 40, y: 55, a: 0 }, { x: 122, y: 60, a: 0 }] },
                { x: 132, y: 67 }, { roadOpts: { rightArrow: 'right', leftArrow: 'straight' } }
            );
            // Case 36: เลน 2 (ตรง/ขวา), เลน 3 (ขวาอย่างเดียว): คัน 1 เลนขวาสุดวิ่งตรงฝ่าฝืนลูกศร ชน คัน 2 ที่เลี้ยวขวา
            if (s === 'cross_arrow_violate_1') return spec('cross4TurnArrows',
                { label: '1', type: 'car', pts: [{ x: 141, y: 136, a: -90 }, { x: 141, y: 92, a: -90 }] },
                { label: '2', type: 'car', signal: 'right', pts: [{ x: 111, y: 136, a: -90 }, { x: 128, y: 84, a: -42 }] },
                { x: 136, y: 88 }, { roadOpts: { l1: 'straight', l2: 'straight_right', l3: 'right' } }
            );
            // Case 37: เลน 2 (ตรงอย่างเดียว): คัน 1 เลี้ยวขวาฝ่าฝืนลูกศรตรง ชน คัน 2 เลน 3 (ตรง/ขวา) ที่ขับตรง
            if (s === 'cross_arrow_violate_2') return spec('cross4TurnArrows',
                { label: '1', type: 'car', signal: 'right', pts: [{ x: 111, y: 136, a: -90 }, { x: 124, y: 84, a: -45 }] },
                { label: '2', type: 'car', pts: [{ x: 141, y: 136, a: -90 }, { x: 141, y: 88, a: -90 }] },
                { x: 133, y: 86 }, { roadOpts: { l1: 'straight', l2: 'straight', l3: 'straight_right' } }
            );
            // Case 38: ทั้งคู่เลี้ยวขวา แต่คัน 1 เลนกลางเลี้ยวล้ำเบียดคัน 2 เลนขวาสุด
            if (s === 'cross_right_wide') return spec('cross4TurnArrows',
                { label: '1', type: 'car', signal: 'right', pts: [{ x: 111, y: 136, a: -90 }, { x: 126, y: 66, a: -30 }] },
                { label: '2', type: 'car', signal: 'right', pts: [{ x: 141, y: 136, a: -90 }, { x: 148, y: 78, a: -25 }] },
                { x: 138, y: 72 }, { roadOpts: { l1: 'straight', l2: 'straight_right', l3: 'right' } }
            );
            // Case 39: ประมาทร่วม — ต่างฝ่ายต่างฝ่าฝืนลูกศร (เลนซ้ายเลี้ยวขวา vs เลนขวาวิ่งตรง)
            if (s === 'cross_both_violate') return spec('cross4TurnArrows',
                { label: '1', type: 'car', pts: [{ x: 111, y: 136, a: -90 }, { x: 122, y: 82, a: -65 }] },
                { label: '2', type: 'car', pts: [{ x: 141, y: 136, a: -90 }, { x: 138, y: 82, a: -115 }] },
                { x: 130, y: 82 }, { roadOpts: { l1: 'straight', l2: 'straight_left', l3: 'right' } }
            );
            // Case 40: ไฟเขียว (1 เข้า) ชนกับรถค้างอยู่ในสี่แยก (2)
            if (s === 'cross_red_light_stuck') return spec('cross4Lights',
                { label: '1', type: 'car', pts: [{ x: 222, y: 99, a: 180 }, { x: 162, y: 99, a: 180 }] },
                { label: '2', type: 'car', pts: [{ x: 156, y: 42, a: 90 }, { x: 156, y: 84, a: 90 }] },
                { x: 159, y: 93 }, { labels: [{ x: 130, y: 14, text: 'รถค้างอยู่ในสี่แยก' }] }
            );
            // Case 41: ทั้งคู่เลี้ยวซ้ายพร้อมกันเบียดกัน
            if (s === 'cross_both_left') return spec('cross4',
                { label: '1', type: 'car', signal: 'left', pts: [{ x: 114, y: 138, a: -90 }, { x: 96, y: 102, a: -135 }] },
                { label: '2', type: 'car', signal: 'left', pts: [{ x: 92, y: 138, a: -90 }, { x: 78, y: 108, a: -135 }] },
                { x: 87, y: 105 }, { roadOpts: { botArrow: 'left', extraBottomSplit: true } }
            );
            // Case 42: 1 เลี้ยวซ้าย (จาก → เข้า ↑) ชนกับ 2 เลี้ยวขวา (จาก ← เข้า ↑)
            if (s === 'cross_left_vs_right') return spec('cross4',
                { label: '1', type: 'car', signal: 'left', pts: [{ x: 42, y: 55, a: 0 }, { x: 96, y: 48, a: -45 }] },
                { label: '2', type: 'car', signal: 'right', pts: [{ x: 210, y: 99, a: 180 }, { x: 122, y: 52, a: -135 }] },
                { x: 110, y: 50 }, { roadOpts: { leftArrow: 'left', rightArrow: 'right' } }
            );
            // Case 43: ประมาทร่วม — ทั้งคู่เลี้ยวขวาเบียดกัน
            if (s === 'cross_both_right') return spec('cross4',
                { label: '1', type: 'car', signal: 'right', pts: [{ x: 104, y: 136, a: -90 }, { x: 122, y: 84, a: -35 }] },
                { label: '2', type: 'car', signal: 'right', pts: [{ x: 159, y: 18, a: 90 }, { x: 142, y: 74, a: 145 }] },
                { x: 132, y: 79 }, { roadOpts: { botArrow: 'right', topArrow: 'right' } }
            );
            // Case 44: เข้าทางร่วมทางแยกพร้อมกัน 3 เลน — 2 จากซ้าย (→) อยู่ซ้ายของ 1 จากล่าง (↑)
            if (s === 'cross_same_time_3lane') return spec('cross4Multi',
                { label: '1', type: 'car', pts: [{ x: 141, y: 138, a: -90 }, { x: 141, y: 86, a: -90 }] },
                { label: '2', type: 'car', pts: [{ x: 35, y: 71, a: 0 }, { x: 118, y: 71, a: 0 }] },
                { x: 130, y: 78 }, { labels: [{ x: 130, y: 17, text: 'เข้าพร้อมกัน (ให้รถซ้ายไปก่อน)' }] }
            );
            // Case 45 & 46: 3 เลน เข้าไม่พร้อมกัน / ออกทางร่วมทางแยก (1 จากซ้ายเข้าชน 2 กำลังผ่าน/ออก)
            return spec('cross4Multi',
                { label: '1', type: 'car', pts: [{ x: 32, y: 57, a: 0 }, { x: 96, y: 57, a: 0 }] },
                { label: '2', type: 'car', pts: [{ x: 111, y: 136, a: -90 }, { x: 111, y: s === 'cross_entering_vs_leaving' ? 28 : 54, a: -90 }] },
                { x: 105, y: 56 }
            );
        }

        // 47-58: หมวดทางเอกตัดทางโท (STOP + ลูกศรเลี้ยว)
        if (c.cat === 'major_minor') {
            if (id >= 53) {
                return spec('yJunc',
                    { label: '1', type: 'car', signal: 'right', pts: [{ x: 215, y: 36, a: 145 }, { x: 144, y: 82, a: 135 }] },
                    { label: '2', type: 'car', pts: [{ x: 110, y: 138, a: -90 }, { x: 122, y: 90, a: -90 }] },
                    { x: 133, y: 86 }, { roadOpts: { botArrow: id === 53 ? 'right' : 'straight', minorArrow: id === 57 ? 'left' : 'right' } }
                );
            }
            // Case 51: ซอยอยู่ทางซ้าย เลี้ยวซ้ายเข้าทางเอกตั้งลำตรงแล้วโดนชนท้าย
            if (s === 'mm_left_safe_rearend') {
                return spec('tJuncLeft',
                    { label: '1', type: 'car', pts: [{ x: 104, y: 140, a: -90 }, { x: 104, y: 88, a: -90 }] },
                    { label: '2', type: 'car', pts: [{ x: 40, y: 56, a: 0 }, { x: 104, y: 46, a: -90 }] },
                    { x: 104, y: 67 }
                );
            }
            if (s === 'mm_overtake_right_turn') {
                return spec('tJunc',
                    { label: '1', type: 'car', pts: [{ x: 96, y: 138, a: -90 }, { x: 132, y: 66, a: -42 }] },
                    { label: '2', type: 'car', signal: 'right', pts: [{ x: 112, y: 138, a: -90 }, { x: 146, y: 82, a: -18 }] },
                    { x: 139, y: 74 }, { roadOpts: { botArrow: 'right', minorArrow: 'left' } }
                );
            }
            return spec('tJunc',
                { label: '1', type: 'car', signal: s.includes('left') ? 'left' : 'right', pts: [{ x: 222, y: 99, a: 180 }, { x: 134, y: 76, a: -135 }] },
                { label: '2', type: 'car', pts: [{ x: 104, y: 138, a: -90 }, { x: 108, y: 76, a: -90 }] },
                { x: 121, y: 76 }, { roadOpts: { minorArrow: s.includes('left') ? 'left' : 'right' } }
            );
        }

        // 59-64: หมวดวงเวียน
        if (c.cat === 'roundabout') {
            if (s === 'rb_rearend') return spec('roundabout',
                { label: '1', type: 'car', pts: [{ x: 162, y: 95, a: 135 }, { x: 130, y: 115, a: 180 }] },
                { label: '2', type: 'car', brake: true, pts: [{ x: 100, y: 108, a: -145 }, { x: 96, y: 104, a: -145 }] },
                { x: 113, y: 110 }
            );
            if (s === 'rb_squeeze_line' || s === 'rb_lane_change') return spec('roundabout',
                { label: '1', type: 'car', pts: [{ x: 84, y: 92, a: -105 }, { x: 94, y: 54, a: -50 }] },
                { label: '2', type: 'car', pts: [{ x: 98, y: 92, a: -95 }, { x: 108, y: 62, a: -50 }] },
                { x: 101, y: 58 }
            );
            return spec('roundabout',
                { label: '1', type: 'car', pts: [{ x: 30, y: 58, a: 0 }, { x: 84, y: 60, a: -12 }] },
                { label: '2', type: 'car', pts: [{ x: 115, y: 115, a: -160 }, { x: 92, y: 74, a: -75 }] },
                { x: 88, y: 67 }
            );
        }

        // 65-66: หมวดขึ้น-ลงสะพาน
        if (c.cat === 'bridge') {
            if (s === 'bridge_up_rollback') return spec('bridgeUp',
                { label: '1', type: 'truck', pts: [{ x: 175, y: 55, a: -19 }, { x: 146, y: 65, a: -19 }] },
                { label: '2', type: 'car', pts: [{ x: 92, y: 84, a: -19 }, { x: 108, y: 78, a: -19 }] },
                { x: 127, y: 72 }, { labels: [{ x: 185, y: 34, text: 'ไหลถอยหลัง!', bg: '#fee2e2', border: '#dc2626', color: '#991b1b' }] }
            );
            return spec('bridgeDown',
                { label: '1', type: 'car', pts: [{ x: 52, y: 42, a: 19 }, { x: 108, y: 62, a: 19 }] },
                { label: '2', type: 'truck', pts: [{ x: 144, y: 74, a: 19 }, { x: 152, y: 77, a: 19 }] },
                { x: 128, y: 69 }
            );
        }

        // 67-80: หมวดลานจอดรถ
        if (c.cat === 'parking') {
            if (s === 'park_ramp_down_up') return spec('parkingRamp',
                { label: '1', type: 'car', pts: [{ x: 50, y: 136, a: -90 }, { x: 96, y: 76, a: -25 }] },
                { label: '2', type: 'car', pts: [{ x: 136, y: 136, a: -90 }, { x: 132, y: 78, a: -90 }] },
                { x: 114, y: 77 }
            );
            if (s === 'park_hit_parked') return spec('parking',
                { label: '1', type: 'car', pts: [{ x: 220, y: 78, a: 180 }, { x: 122, y: 92, a: 145 }] },
                { label: '2', type: 'car', pts: [{ x: 85, y: 132, a: 90 }, { x: 85, y: 132, a: 90 }] },
                { x: 100, y: 112 }, { labels: [{ x: 45, y: 132, text: 'รถจอดอยู่' }] }
            );
            if (s === 'park_wrongway_lane' || s === 'park_wrongway_vs_out') return spec('parking',
                { label: '1', type: 'car', pts: [{ x: 35, y: 78, a: 0 }, { x: 118, y: 78, a: 0 }] },
                { label: '2', type: 'car', pts: [{ x: 215, y: 78, a: 180 }, { x: 158, y: 78, a: 180 }] },
                { x: 138, y: 78 }, { labels: [{ x: 58, y: 54, text: 'ขับย้อนศร', bg: '#fee2e2', border: '#dc2626', color: '#991b1b' }] }
            );
            return spec('parking',
                { label: '1', type: 'car', signal: 'hazard', pts: [{ x: 122, y: 20, a: -90 }, { x: 128, y: 66, a: -118 }] },
                { label: '2', type: 'car', pts: [{ x: 218, y: 78, a: 180 }, { x: 158, y: 78, a: 180 }] },
                { x: 143, y: 72 }
            );
        }

        // 81-85: หมวดทางยังไม่เปิดใช้
        if (c.cat === 'unopened') {
            return spec('unopened',
                { label: '1', type: 'car', pts: [{ x: 52, y: 44, a: 0 }, { x: 122, y: 44, a: 0 }] },
                { label: '2', type: 'car', pts: [{ x: 215, y: 44, a: 180 }, { x: 162, y: 44, a: 180 }] },
                { x: 142, y: 44 }
            );
        }

        // 86-91: หมวดชนคน สัตว์ สิ่งของ
        if (c.cat === 'pedestrian_animal') {
            if (s === 'ped_hit_person' || s === 'ped_hit_push_bike') return spec('oneWayShoulder',
                { label: '1', type: 'car', pts: [{ x: 40, y: 34, a: 0 }, { x: 125, y: 34, a: 0 }] },
                { label: '2', type: 'person', pts: [{ x: 162, y: 20, a: 0 }, { x: 156, y: 34, a: 0 }] },
                { x: 143, y: 34 }
            );
            if (s === 'ped_bike_cut') return spec('cross4',
                { label: '1', type: 'bike', pts: [{ x: 42, y: 55, a: 0 }, { x: 100, y: 68, a: 25 }] },
                { label: '2', type: 'car', pts: [{ x: 104, y: 138, a: -90 }, { x: 104, y: 84, a: -90 }] },
                { x: 102, y: 76 }
            );
            if (s === 'ped_animal_sign' || s === 'ped_animal_nosign') return spec('oneWayShoulder',
                { label: '1', type: 'car', pts: [{ x: 35, y: 58, a: 0 }, { x: 112, y: 58, a: 0 }] },
                { label: '2', type: 'cow', pts: [{ x: 160, y: 30, a: 0 }, { x: 146, y: 58, a: 0 }] },
                { x: 130, y: 58 }, { labels: s === 'ped_animal_sign' ? [{ x: 46, y: 24, text: 'เขตป้ายเตือนสัตว์' }] : [{ x: 196, y: 124, text: 'เขตไม่มีป้ายเตือน' }] }
            );
            return spec('oneWayShoulder',
                { label: '1', type: 'truck', pts: [{ x: 110, y: 58, a: 0 }, { x: 185, y: 58, a: 0 }] },
                { label: '2', type: 'car', pts: [{ x: 32, y: 58, a: 0 }, { x: 106, y: 58, a: 0 }] },
                { x: 124, y: 58 }, { labels: [{ x: 124, y: 82, text: 'ของตกใส่', bg: '#fef3c7', border: '#d97706' }] }
            );
        }

        // 92-121: หมวดรถยนต์ / รถจักรยานยนต์
        if (c.cat === 'car_moto') {
            if (s === 'cm_moto_hit_door' || s === 'cm_car_open_door') {
                const carNum = s === 'cm_car_open_door' ? '1' : '2';
                const motoNum = s === 'cm_car_open_door' ? '2' : '1';
                return spec('oneWayShoulder',
                    { label: motoNum, type: 'moto', pts: [{ x: 42, y: 38, a: 0 }, { x: 134, y: 38, a: 0 }] },
                    { label: carNum, type: 'car', openDoor: true, pts: [{ x: 142, y: 58, a: 0 }, { x: 142, y: 58, a: 0 }] },
                    { x: 144, y: 42 }, { labels: [{ x: 185, y: 24, text: 'เปิดประตูรถกะทันหัน' }] }
                );
            }
            if (s === 'cm_car_rearend_moto' || s === 'cm_car_rearend_moto_fast' || s === 'cm_car_rearend_fallen_moto') {
                return spec('straight2',
                    { label: '1', type: 'car', pts: [{ x: 36, y: 50, a: 0 }, { x: 118, y: 50, a: 0 }] },
                    { label: '2', type: 'moto', brake: true, pts: [{ x: 150, y: 50, a: 0 }, { x: 152, y: 50, a: 0 }] },
                    { x: 136, y: 50 }
                );
            }
            if (s === 'cm_shoulder_rearend' || s === 'cm_shoulder_vs_wrongway' || s === 'cm_moto_wrongway') {
                const isWrong = s !== 'cm_shoulder_rearend';
                return spec('oneWayShoulder',
                    { label: '1', type: isWrong && s === 'cm_moto_wrongway' ? 'moto' : 'car', pts: [{ x: 40, y: 26, a: 0 }, { x: 122, y: 26, a: 0 }] },
                    { label: '2', type: 'moto', pts: [{ x: isWrong ? 225 : 155, y: 26, a: isWrong ? 180 : 0 }, { x: 154, y: 26, a: isWrong ? 180 : 0 }] },
                    { x: 138, y: 26 }
                );
            }
            // สามแยก (100-107, 112-114, 117-119) — ใช้ทางสามแยก tJuncNoStop พร้อมลูกศรเลี้ยวซ้าย/ขวา
            if (['cm_t_left_straight', 'cm_moto_overtake_left', 'cm_car_left_squeeze', 'cm_t_right_straight',
                 'cm_moto_right_cut', 'cm_moto_filter_stopped', 'cm_moto_overtake_right_cut', 'cm_car_left_parallel',
                 'cm_brake_fall_nohit', 'cm_brake_fall_hit', 'cm_moto_rearend_turned', 'cm_car_nosignal_right',
                 'cm_moto_pass_signal_right', 'cm_moto_rearend_waiting'].includes(s)) {
                const isLeftTurn = s.includes('left');
                return spec('tJuncNoStop',
                    { label: '1', type: s.includes('car_') ? 'car' : 'moto', signal: isLeftTurn ? 'left' : (s === 'cm_car_nosignal_right' ? '' : 'right'),
                      pts: isLeftTurn
                        ? [{ x: 104, y: 136, a: -90 }, { x: 150, y: 90, a: 18 }]
                        : [{ x: 104, y: 134, a: -90 }, { x: 138, y: 80, a: -22 }] },
                    { label: '2', type: s.includes('car_') ? 'moto' : 'car', brake: true,
                      pts: [{ x: 224, y: 98, a: 180 }, { x: 162, y: 94, a: 180 }] },
                    { x: 150, y: 87 },
                    {
                        roadOpts: { botArrow: isLeftTurn ? 'left' : 'right', minorArrow: 'straight' },
                        labels: s.includes('brake') ? [{ x: 185, y: 65, text: 'เบรคล้ม' }] : (s === 'cm_car_nosignal_right' ? [{ x: 165, y: 55, text: 'ไม่เปิดไฟเลี้ยว', bg: '#fee2e2', border: '#dc2626', color: '#991b1b' }] : [])
                    }
                );
            }
            if (s === 'cm_moto_greenlight_squeeze') {
                return spec('cross4Lights',
                    { label: '1', type: 'car', pts: [{ x: 88, y: 120, a: -90 }, { x: 96, y: 56, a: -90 }] },
                    { label: '2', type: 'moto', pts: [{ x: 82, y: 42, a: -90 }, { x: 82, y: 42, a: -90 }] },
                    { x: 89, y: 49 }
                );
            }
            return spec('straight2',
                { label: '1', type: 'moto', pts: [{ x: 45, y: 42, a: 0 }, { x: 132, y: 74, a: 18 }] },
                { label: '2', type: 'car', pts: [{ x: 55, y: 92, a: 0 }, { x: 138, y: 90, a: 0 }] },
                { x: 136, y: 82 }
            );
        }

        // 122-131: หมวด Bus Lane
        if (c.cat === 'bus_lane') {
            if (s === 'bus_soi_left_hit' || s === 'bus_soi_left_cut_car' || s === 'bus_turn_right_into_soi') {
                return spec('busLaneSoi',
                    { label: '1', type: 'car', signal: 'left', pts: [{ x: 157, y: 8, a: 90 }, { x: 144, y: 34, a: 142 }] },
                    { label: '2', type: 'bus', pts: [{ x: 45, y: 35, a: 0 }, { x: 112, y: 35, a: 0 }] },
                    { x: 130, y: 35 }
                );
            }
            return spec('busLane',
                { label: '1', type: 'car', signal: 'left', pts: [{ x: 50, y: 78, a: 0 }, { x: 140, y: 48, a: -18 }] },
                { label: '2', type: 'bus', pts: [{ x: 45, y: 35, a: 0 }, { x: 132, y: 35, a: 0 }] },
                { x: 138, y: 42 }
            );
        }

        // 132-157: หมวดรถพ่วง / ลากจูง (แก้ไขกรณีที่ 145 และ 148-157 ให้ตรงตาม PDF และลูกศร 3 เลน!)
        if (c.cat === 'trailer') {
            if (id === 145) return spec('cross4',
                { label: '1', type: 'trailer', pts: [{ x: 222, y: 98, a: 180 }, { x: 152, y: 98, a: 180 }] },
                { label: '2', type: 'car', pts: [{ x: 104, y: 138, a: -90 }, { x: 104, y: 96, a: -90 }] },
                { x: 118, y: 97 }, { labels: [{ x: 130, y: 17, text: 'เข้าพร้อมกัน (ให้รถซ้ายไปก่อน)' }] }
            );
            if ([148, 149, 150, 151].includes(id)) return spec('cross4TurnArrows',
                { label: '1', type: 'trailer', signal: 'right', pts: [{ x: 111, y: 136, a: -90 }, { x: 124, y: 80, a: -35 }] },
                { label: '2', type: 'car', pts: [{ x: 141, y: 136, a: -90 }, { x: 141, y: 84, a: -90 }] },
                { x: 132, y: 82 }, { roadOpts: { l1: 'straight', l2: 'straight', l3: 'straight_right' } }
            );
            if (id === 152) return spec('cross4Lights',
                { label: '1', type: 'car', pts: [{ x: 159, y: 18, a: 90 }, { x: 159, y: 58, a: 90 }] },
                { label: '2', type: 'trailer', pts: [{ x: 50, y: 78, a: 0 }, { x: 152, y: 78, a: 0 }] },
                { x: 156, y: 72 }, { labels: [{ x: 130, y: 14, text: 'รถพ่วงค้างในสี่แยก' }] }
            );
            if ([156, 157].includes(id)) return spec('cross4Multi',
                { label: '1', type: 'car', pts: [{ x: 35, y: 57, a: 0 }, { x: 96, y: 57, a: 0 }] },
                { label: '2', type: 'trailer', pts: [{ x: 111, y: 136, a: -90 }, { x: 111, y: 58, a: -90 }] },
                { x: 104, y: 57 }
            );
            if (s.startsWith('tr_cross_')) {
                return spec('cross4',
                    { label: '1', type: 'trailer', pts: [{ x: 104, y: 140, a: -90 }, { x: 122, y: 78, a: -42 }] },
                    { label: '2', type: 'car', pts: [{ x: 222, y: 98, a: 180 }, { x: 158, y: 96, a: 180 }] },
                    { x: 140, y: 88 }, { roadOpts: { botArrow: s.includes('left') ? 'left' : (s.includes('right') ? 'right' : 'straight') } }
                );
            }
            if (s.startsWith('tr_uturn_')) {
                return spec('uturn',
                    { label: '1', type: 'trailer', signal: 'right', pts: [{ x: 88, y: 54, a: 20 }, { x: 122, y: 92, a: 105 }] },
                    { label: '2', type: 'car', pts: [{ x: 228, y: 98, a: 180 }, { x: 158, y: 98, a: 180 }] },
                    { x: 140, y: 95 }
                );
            }
            return spec('straight2',
                { label: '1', type: 'trailer', pts: [{ x: 45, y: 56, a: 0 }, { x: 132, y: 80, a: 16 }] },
                { label: '2', type: 'car', pts: [{ x: 55, y: 102, a: 0 }, { x: 138, y: 100, a: 0 }] },
                { x: 135, y: 90 }
            );
        }

        // 158-162: รถบรรทุกจอดเสีย (กลางวัน/กลางคืน)
        if (c.cat === 'parked_truck') {
            const isNight = s.includes('night');
            const hazard = s.includes('signal') || s.includes('lit');
            const onShoulder = s.includes('shoulder');
            const ty = onShoulder ? 28 : 56;
            const road = isNight ? (onShoulder ? 'nightShoulder' : 'nightLane') : 'oneWayShoulder';
            const tag = isNight ? (hazard ? 'กลางคืน • เปิดไฟฉุกเฉิน' : 'กลางคืน • ไม่เปิดไฟ!') : 'กลางวัน • เปิดไฟฉุกเฉิน';

            if (s === 'truck_night_lane_unlit' || s === 'truck_night_shoulder_unlit') {
                return spec(road,
                    { label: '1', type: 'truck', hazard: false, pts: [{ x: 155, y: ty, a: 0 }, { x: 155, y: ty, a: 0 }] },
                    { label: '2', type: 'car', headlight: true, pts: [{ x: 35, y: ty + 8, a: 0 }, { x: 108, y: ty + 8, a: 0 }] },
                    { x: 126, y: ty + 4 }, { labels: [{ x: 130, y: 12, text: tag, bg: '#fee2e2', border: '#dc2626', color: '#991b1b' }] }
                );
            }
            return spec(road,
                { label: '1', type: 'car', headlight: isNight, pts: [{ x: 35, y: ty + 4, a: 0 }, { x: 108, y: ty + 4, a: 0 }] },
                { label: '2', type: 'truck', signal: hazard ? 'hazard' : '', pts: [{ x: 155, y: ty, a: 0 }, { x: 155, y: ty, a: 0 }] },
                { x: 126, y: ty + 2 }, { labels: [{ x: 130, y: 12, text: tag, bg: isNight ? '#fef08a' : '#e0f2fe', border: '#0284c7' }] }
            );
        }

        return spec('straight2',
            { label: '1', type: 'car', pts: [{ x: 40, y: 55, a: 0 }, { x: 115, y: 55, a: 0 }] },
            { label: '2', type: 'car', pts: [{ x: 155, y: 55, a: 0 }, { x: 155, y: 55, a: 0 }] },
            { x: 135, y: 55 }
        );
    }

    window.renderTrafficDiagram = function (c, extraClass = '', progress = 0.94, blinkOn = true) {
        const colors = getColors(c);
        const sp = buildSpec(c);
        const colMap = { '1': colors.c1, '2': colors.c2, '3': colors.c3 };

        let svg = renderRoad(sp.road, sp.roadOpts);

        sp.vehicles.forEach(v => {
            const vc = colMap[v.label] || colors.gray;
            svg += drawTrail(v.pts, vc.fill);
        });

        sp.labels.forEach(lb => {
            svg += callout(lb.x, lb.y, lb.text, lb.color, lb.bg, lb.border);
        });

        sp.vehicles.forEach(v => {
            const vc = colMap[v.label] || colors.gray;
            svg += drawVehicle(v, vc, progress, blinkOn);
        });

        if (sp.crash) {
            svg += crashBurst(sp.crash.x, sp.crash.y, progress);
        }

        return `<svg viewBox="0 0 260 155" class="w-full h-auto block rounded-lg border border-slate-300 dark:border-slate-700 ${extraClass}" xmlns="http://www.w3.org/2000/svg">${svg}</svg>`;
    };
})();
