function deg2rad(angle) {
    return angle * Math.PI / 180;
}

// p: xyz vertex coords
// t: uv tex coords
function Vertex(p, t) {
    this.p = p;
    this.t = t;
    this.normal = [0, 0, 0];
    this.tangent = [0, 0, 0];
    this.triangles = [];
}

function Triangle(v0, v1, v2) {
    this.v0 = v0;
    this.v1 = v1;
    this.v2 = v2;
    this.normal = [0, 0, 0];
    this.tangent = [0, 0, 0];
}

function subVec(a, b) {
    return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function crossVec(a, b) {
    return [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0]
    ];
}

function normalizeVec(v) {
    let len = Math.hypot(v[0], v[1], v[2]);
    if (len > 1e-8) {
        return [v[0] / len, v[1] / len, v[2] / len];
    }
    return [1, 0, 0];
}

// Model Constructor function
function Model(name) {
    this.name = name;
    this.iVertexBuffer    = gl.createBuffer();
    this.iNormalBuffer    = gl.createBuffer();
    this.iTangentBuffer   = gl.createBuffer();
    this.iTexCoordsBuffer = gl.createBuffer();
    this.iIndexBuffer     = gl.createBuffer();
    this.count = 0;

    // ідентифікатори трьох текстур
    this.idTextureDiffuse  = -1;
    this.idTextureSpecular = -1;
    this.idTextureNormal   = -1;

    this.BufferData = function(vertices, normals, tangents, indices, texCoords) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.iVertexBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iNormalBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, normals, gl.STATIC_DRAW);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iTangentBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, tangents, gl.STATIC_DRAW);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iTexCoordsBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, texCoords, gl.STATIC_DRAW);

        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.iIndexBuffer);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

        this.count = indices.length;
    };

    this.Draw = function() {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.idTextureDiffuse);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, this.idTextureSpecular);

        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, this.idTextureNormal);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iVertexBuffer);
        gl.vertexAttribPointer(shProgram.iAttribVertex, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shProgram.iAttribVertex);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iNormalBuffer);
        gl.vertexAttribPointer(shProgram.iAttribNormal, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shProgram.iAttribNormal);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iTangentBuffer);
        gl.vertexAttribPointer(shProgram.iAttribTangent, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shProgram.iAttribTangent);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.iTexCoordsBuffer);
        gl.vertexAttribPointer(shProgram.iAttribTexCoords, 2, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(shProgram.iAttribTexCoords);

        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.iIndexBuffer);
        gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0);
    };
}

function CreateSurfaceData(data, uSteps = 60, vSteps = 30) {
    let vertices = [];
    let triangles = [];

    // параметри Wallis's Conical Edge (Варіант 12)
    const a = 1.05;
    const b = 1.0;
    const c = 1.0;

    const uMin = 0.0;
    const uMax = 2.0 * Math.PI;
    const vMin = -1.2;
    const vMax = 1.2;

    // генерація сітки вершин, текстурних координат та дотичних вздовж U
    for (let i = 0; i <= uSteps; i++) {
        let uNorm = i / uSteps;
        let u = uMin + uNorm * (uMax - uMin);
        let cosU = Math.cos(u);
        let sinU = Math.sin(u);
        let root = Math.sqrt(Math.max(1e-6, a * a - b * b * cosU * cosU));
        let z = c * root;

        for (let j = 0; j <= vSteps; j++) {
            let vNorm = j / vSteps;
            let v = vMin + vNorm * (vMax - vMin);
            let x = v * cosU;
            let y = v * sinU;

            let vert = new Vertex([x, y, z], [uNorm, vNorm]);

            // аналітична дотична вздовж напрямку U (dP / du)
            let tx = -v * sinU;
            let ty = v * cosU;
            let tz = (c * b * b * cosU * sinU) / root;

            // якщо v близьке до 0, беремо напрямок за межею v -> 0+
            if (Math.hypot(tx, ty, tz) < 1e-6) {
                tx = -sinU;
                ty = cosU;
                tz = 0;
            }
            vert.tangent = normalizeVec([tx, ty, tz]);

            vertices.push(vert);
        }
    }

    // побудова трикутників та прив'язка їх до вершин
    const rowLen = vSteps + 1;
    for (let i = 0; i < uSteps; i++) {
        for (let j = 0; j < vSteps; j++) {
            let v0 = i * rowLen + j;
            let v1 = (i + 1) * rowLen + j;
            let v2 = (i + 1) * rowLen + (j + 1);
            let v3 = i * rowLen + (j + 1);

            let t1 = new Triangle(v0, v1, v2);
            let t1Idx = triangles.length;
            triangles.push(t1);
            vertices[v0].triangles.push(t1Idx);
            vertices[v1].triangles.push(t1Idx);
            vertices[v2].triangles.push(t1Idx);

            let t2 = new Triangle(v0, v2, v3);
            let t2Idx = triangles.length;
            triangles.push(t2);
            vertices[v0].triangles.push(t2Idx);
            vertices[v2].triangles.push(t2Idx);
            vertices[v3].triangles.push(t2Idx);
        }
    }

    // обчислення нормалі кожного трикутника
    for (let i = 0; i < triangles.length; i++) {
        let t = triangles[i];
        let p0 = vertices[t.v0].p;
        let p1 = vertices[t.v1].p;
        let p2 = vertices[t.v2].p;

        let edge1 = subVec(p1, p0);
        let edge2 = subVec(p2, p0);
        t.normal = normalizeVec(crossVec(edge1, edge2));
    }

    // Facet Average normal для кожної вершини
    for (let i = 0; i < vertices.length; i++) {
        let v = vertices[i];
        let sum = [0, 0, 0];

        for (let k = 0; k < v.triangles.length; k++) {
            let triNormal = triangles[v.triangles[k]].normal;
            sum[0] += triNormal[0];
            sum[1] += triNormal[1];
            sum[2] += triNormal[2];
        }

        v.normal = normalizeVec(sum);
    }

    // формування типізованих масивів
    data.verticesF32  = new Float32Array(vertices.length * 3);
    data.normalsF32   = new Float32Array(vertices.length * 3);
    data.tangentsF32  = new Float32Array(vertices.length * 3);
    data.texcoordsF32 = new Float32Array(vertices.length * 2);

    for (let i = 0; i < vertices.length; i++) {
        data.verticesF32[i * 3 + 0] = vertices[i].p[0];
        data.verticesF32[i * 3 + 1] = vertices[i].p[1];
        data.verticesF32[i * 3 + 2] = vertices[i].p[2];

        data.normalsF32[i * 3 + 0] = vertices[i].normal[0];
        data.normalsF32[i * 3 + 1] = vertices[i].normal[1];
        data.normalsF32[i * 3 + 2] = vertices[i].normal[2];

        data.tangentsF32[i * 3 + 0] = vertices[i].tangent[0];
        data.tangentsF32[i * 3 + 1] = vertices[i].tangent[1];
        data.tangentsF32[i * 3 + 2] = vertices[i].tangent[2];

        data.texcoordsF32[i * 2 + 0] = vertices[i].t[0];
        data.texcoordsF32[i * 2 + 1] = vertices[i].t[1];
    }

    data.indicesU16 = new Uint16Array(triangles.length * 3);
    for (let i = 0; i < triangles.length; i++) {
        data.indicesU16[i * 3 + 0] = triangles[i].v0;
        data.indicesU16[i * 3 + 1] = triangles[i].v1;
        data.indicesU16[i * 3 + 2] = triangles[i].v2;
    }
}

// Обчислення 3D-координат точки на поверхні за нормалізованими параметрами (uNorm, vNorm) у [0, 1]
function GetSurfacePoint(uNorm, vNorm) {
    const a = 1.05;
    const b = 1.0;
    const c = 1.0;

    const u = uNorm * 2.0 * Math.PI;
    const v = -1.2 + vNorm * 2.4;

    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    const z = c * Math.sqrt(Math.max(1e-6, a * a - b * b * cosU * cosU));
    const x = v * cosU;
    const y = v * sinU;

    return [x, y, z];
}