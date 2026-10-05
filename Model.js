'use strict';

function CreateModelData() {
    let vertexList = [];

    // Константи моделі Wallis's Conical Edge
    const a = 1.05;
    const b = 1.0;
    const c = 1.0;

    // Кількість кроків розбиття
    const uSteps = 60;
    const vSteps = 30;

    // Діапазони параметрів
    const uMin = 0;
    const uMax = 2 * Math.PI;
    const vMin = -1.2;
    const vMax = 1.2;

    // Функція обчислення точки поверхні за аналітичною формулою
    function evalPoint(u, v) {
        const x = v * Math.cos(u);
        const y = v * Math.sin(u);
        const underRoot = Math.max(0, a * a - b * b * Math.cos(u) * Math.cos(u));
        const z = c * Math.sqrt(underRoot);
        return [x, y, z];
    }

    // 1. Набір U-поліліній (v = const, u змінюється)
    for (let j = 0; j <= vSteps; j++) {
        const v = vMin + (j / vSteps) * (vMax - vMin);
        for (let i = 0; i <= uSteps; i++) {
            const u = uMin + (i / uSteps) * (uMax - uMin);
            const p = evalPoint(u, v);
            vertexList.push(p[0], p[1], p[2]);
        }
    }

    // 2. Набір V-поліліній (u = const, v змінюється)
    for (let i = 0; i <= uSteps; i++) {
        const u = uMin + (i / uSteps) * (uMax - uMin);
        for (let j = 0; j <= vSteps; j++) {
            const v = vMin + (j / vSteps) * (vMax - vMin);
            const p = evalPoint(u, v);
            vertexList.push(p[0], p[1], p[2]);
        }
    }

    return {
        vertexList: new Float32Array(vertexList),
        uSteps: uSteps,
        vSteps: vSteps
    };
}

class Model {
    constructor(gl) {
        this.gl = gl;
        this.data = CreateModelData();

        this.iVertexBuffer = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.iVertexBuffer);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, this.data.vertexList, this.gl.STATIC_DRAW);

        this.count = this.data.vertexList.length / 3;
    }

    draw(shProgram) {
        const gl = this.gl;
        const aVertexPosition = shProgram.iAttribVertex;

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iVertexBuffer);
        gl.vertexAttribPointer(aVertexPosition, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(aVertexPosition);

        const uPointCount = this.data.uSteps + 1;
        const vPointCount = this.data.vSteps + 1;

        // Малювання сімейства U-поліліній
        let offset = 0;
        for (let j = 0; j <= this.data.vSteps; j++) {
            gl.drawArrays(gl.LINE_STRIP, offset, uPointCount);
            offset += uPointCount;
        }

        // Малювання сімейства V-поліліній
        for (let i = 0; i <= this.data.uSteps; i++) {
            gl.drawArrays(gl.LINE_STRIP, offset, vPointCount);
            offset += vPointCount;
        }
    }
}