
(() => {
    // config
    const PLANK_LENGTH = 400; // px (matches CSS)
    const MAX_ANGLE = 30; // degrees
    const ANGLE_SCALE = 10; // divisor to map torque diff to degrees (from requirement)
    const STORAGE_KEY = 'seesaw_state_v1';

    // SPRING-DAMPER constants (tuned)
    // We model angular motion: a = -k*(theta - target) - c * omega
    // k (stiffness) and c (damping). For near-critical damping, c ≈ 2 * sqrt(k)
    const K_STIFFNESS = 45.0;         // spring stiffness (higher => faster)
    const C_DAMPING = 13.5;          // damping (higher => less overshoot)
    const EPSILON_ANGLE = 0.02;      // degrees - below this we snap to target
    const EPSILON_VELOCITY = 0.02;   // deg/s - below this we zero velocity

    // DOM
    const plank = document.getElementById('plank');
    const seesawContainer = document.getElementById('seesawContainer');
    const objectsLayer = document.getElementById('objectsLayer');
    const leftWeightEl = document.getElementById('leftWeight');
    const rightWeightEl = document.getElementById('rightWeight');
    const resetBtn = document.getElementById('resetBtn');
    const showWeightsCheckbox = document.getElementById('showWeights');

    // state
    let objects = []; // {id, weight, distance, _el, _label}
    let currentAngle = 0; // degrees (visual angle)
    let angularVelocity = 0; // deg/sec

    // restore if available
    loadState();

    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function rndInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }

    function computeTargetAngle() {
        let leftTorque = 0;
        let rightTorque = 0;
        for (const o of objects) {
            const t = Math.abs(o.distance) * o.weight;
            if (o.distance < 0) leftTorque += t;
            else rightTorque += t;
        }
        const diff = rightTorque - leftTorque;
        const angle = clamp(diff / ANGLE_SCALE, -MAX_ANGLE, MAX_ANGLE);
        return { angle, leftTorque, rightTorque };
    }

    function renderTotals(leftTorque, rightTorque) {
        let leftW = 0, rightW = 0;
        for (const o of objects) {
            if (o.distance < 0) leftW += o.weight; else rightW += o.weight;
        }
        leftWeightEl.textContent = leftW;
        rightWeightEl.textContent = rightW;
    }

    function createObjectElement(obj) {
        const el = document.createElement('div');
        el.className = 'weight';
        el.dataset.id = obj.id;
        el.title = `${obj.weight} kg`;
        const color = weightToColor(obj.weight);
        el.style.background = color;
        el.textContent = obj.weight;

        const label = document.createElement('div');
        label.className = 'weight-label';
        label.textContent = `${obj.weight} kg`;
        label.style.display = showWeightsCheckbox.checked ? 'block' : 'none';

        obj._el = el;
        obj._label = label;
        objectsLayer.appendChild(el);
        el.appendChild(label);


        positionObjectElement(obj);
    }

    function positionObjectElement(obj) {
        const el = obj._el;
        if (!el) return;
        const half = PLANK_LENGTH / 2;
        el.style.left = `${(obj.distance + half)}px`;
    }



    function weightToColor(w) {
        const t = (w - 1) / 9;
        const r = Math.round(60 + (220 - 60) * t);
        const g = Math.round(140 - (80 * t));
        const b = Math.round(200 - (80 * t));
        return `rgb(${r},${g},${b})`;
    }

    function handlePlankClick(ev) {
        const clickX = ev.clientX;
        const clickY = ev.clientY;

        const plankRect = plank.getBoundingClientRect();
        const centerX = plankRect.left + plankRect.width / 2;
        const centerY = plankRect.top + plankRect.height / 2;

        const angleRad = currentAngle * Math.PI / 180;
        const ux = Math.cos(angleRad);
        const uy = Math.sin(angleRad);

        const dx = clickX - centerX;
        const dy = clickY - centerY;

        let projected = dx * ux + dy * uy;
        const half = plankRect.width / 2;
        projected = clamp(projected, -half + 6, half - 6);

        const weight = rndInt(1, 10);

        const obj = {
            id: 'o' + Date.now() + Math.floor(Math.random() * 1000),
            weight,
            distance: projected
        };
        objects.push(obj);
        createObjectElement(obj);
        saveState();

        // small impulse to avoid feeling sluggish for a single heavy drop
        // optional: add a tiny velocity impulse proportional to weight and distance sign
        const impulse = (weight / 10) * (projected / half) * 6.0;
        angularVelocity += impulse;
    }

    // animation loop
    let lastTs = null;
    function step(ts) {
        if (!lastTs) lastTs = ts;
        const dt = Math.min((ts - lastTs) / 1000, 0.04); // cap dt to avoid big jumps
        lastTs = ts;

        const { angle: targetAngle, leftTorque, rightTorque } = computeTargetAngle();

        // spring-damper: a = -k*(theta - target) - c * omega
        const error = currentAngle - targetAngle;
        const accel = -K_STIFFNESS * error - C_DAMPING * angularVelocity;

        angularVelocity += accel * dt;
        currentAngle += angularVelocity * dt;

        // small thresholds to stop micro oscillations
        if (Math.abs(currentAngle - targetAngle) < EPSILON_ANGLE && Math.abs(angularVelocity) < EPSILON_VELOCITY) {
            currentAngle = targetAngle;
            angularVelocity = 0;
        }

        // clamp sanity
        currentAngle = clamp(currentAngle, -MAX_ANGLE * 1.2, MAX_ANGLE * 1.2);

        plank.style.transform = `rotate(${currentAngle}deg)`;



        renderTotals(leftTorque, rightTorque);

        requestAnimationFrame(step);
    }

    // persistence
    function saveState() {
        try {
            const data = objects.map(o => ({ id: o.id, weight: o.weight, distance: o.distance }));
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        } catch (e) { console.warn('Could not save state', e); }
    }
    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return;
            const arr = JSON.parse(raw);
            if (!Array.isArray(arr)) return;
            objects = arr.map(o => ({ ...o }));
            window.addEventListener('DOMContentLoaded', () => {
                for (const o of objects) createObjectElement(o);
            });
        } catch (e) { console.warn('Could not restore state', e); }
    }

    function resetAll() {
        objects = [];
        objectsLayer.querySelectorAll('.weight, .weight-label').forEach(el => el.remove());
        saveState();
        currentAngle = 0;
        angularVelocity = 0;
        plank.style.transform = `rotate(0deg)`;
        leftWeightEl.textContent = '0';
        rightWeightEl.textContent = '0';
    }

    // events
    plank.addEventListener('click', handlePlankClick);
    resetBtn.addEventListener('click', () => {
        if (!confirm('Reset the seesaw and remove all weights?')) return;
        resetAll();
    });
    showWeightsCheckbox.addEventListener('change', () => {
        const show = showWeightsCheckbox.checked;
        document.querySelectorAll('.weight-label').forEach(l => {
            l.style.display = show ? 'block' : 'none';
        });
        try { localStorage.setItem(STORAGE_KEY + '_labels', JSON.stringify(show)); } catch { }
    });

    try {
        const pref = JSON.parse(localStorage.getItem(STORAGE_KEY + '_labels'));
        if (typeof pref === 'boolean') {
            showWeightsCheckbox.checked = pref;
        }
    } catch (e) { }

    window.addEventListener('resize', () => {
        for (const o of objects) positionObjectElement(o);
    });

    window.addEventListener('DOMContentLoaded', () => {
        if (objects.length) {
            for (const o of objects) {
                if (!o._el) createObjectElement(o);
            }
        }
        requestAnimationFrame(step);
    });

})();
