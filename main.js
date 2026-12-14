'use strict';

let gl;                         // The webgl context.
let surface;                    // A surface model
let shProgram;                  // A shader program
let spaceball;                  // A SimpleRotator object
let lightAngle = 0.0;           // Кут обертання джерела світла

// Параметри обертання текстури навколо точки (u0, v0)
let pivotU = 0.5;               // Координата u0 у діапазоні [0, 1]
let pivotV = 0.5;               // Координата v0 у діапазоні [0, 1]
let texAngleRad = 0.0;          // Кут повороту текстури в радіанах
let markerBuffer;               // Буфер для відображення точки (u0, v0) на поверхні

function ShaderProgram(name, program) {
    this.name = name;
    this.prog = program;

    this.iAttribVertex    = -1;
    this.iAttribNormal    = -1;
    this.iAttribTangent   = -1;
    this.iAttribTexCoords = -1;

    this.iModelViewProjectionMatrix = -1;
    this.iModelViewMatrix           = -1;
    this.iNormalMatrix              = -1;
    this.iLightPosition             = -1;

    this.iPivotPoint  = -1;
    this.iTexRotation = -1;
    this.iIsMarker    = -1;

    this.iTMU0 = -1;
    this.iTMU1 = -1;
    this.iTMU2 = -1;

    this.Use = function() {
        gl.useProgram(this.prog);
    };
}

function getNormalMatrix3(mat4) {
    let inv = m4.inverse(mat4);
    let transp = m4.transpose(inv);
    return new Float32Array([
        transp[0], transp[1], transp[2],
        transp[4], transp[5], transp[6],
        transp[8], transp[9], transp[10]
    ]);
}

function draw() {
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    let projection = m4.perspective(Math.PI / 8, 1, 5, 16);
    let modelView = spaceball.getViewMatrix();

    let rotateToPointZero = m4.axisRotation([0.707, 0.707, 0], 0.7);
    let translateToPointZero = m4.translation(0, 0, -10);

    let matAccum0 = m4.multiply(rotateToPointZero, modelView);
    let matAccum1 = m4.multiply(translateToPointZero, matAccum0);

    let modelViewProjection = m4.multiply(projection, matAccum1);
    let normalMatrix = getNormalMatrix3(matAccum1);

    gl.uniformMatrix4fv(shProgram.iModelViewMatrix, false, matAccum1);
    gl.uniformMatrix4fv(shProgram.iModelViewProjectionMatrix, false, modelViewProjection);
    gl.uniformMatrix3fv(shProgram.iNormalMatrix, false, normalMatrix);

    // Обертання точкового джерела світла
    let lightRadius = 3.0;
    let lightWorld = [
        lightRadius * Math.cos(lightAngle),
        lightRadius * Math.sin(lightAngle),
        1.8
    ];
    let lightView = m4.transformPoint(matAccum1, lightWorld);
    gl.uniform3fv(shProgram.iLightPosition, [lightView[0], lightView[1], lightView[2]]);

    // Передача параметрів обертання текстури навколо точки (pivotU, pivotV)
    gl.uniform2f(shProgram.iPivotPoint, pivotU, pivotV);
    gl.uniform1f(shProgram.iTexRotation, texAngleRad);

    // 1. Малюємо саму поверхню
    gl.uniform1i(shProgram.iIsMarker, 0);
    gl.uniform1i(shProgram.iTMU0, 0);
    gl.uniform1i(shProgram.iTMU1, 1);
    gl.uniform1i(shProgram.iTMU2, 2);
    surface.Draw();

    // 2. Малюємо маркер поточної точки (u0, v0) на поверхні
    let markerPos = GetSurfacePoint(pivotU, pivotV);
    gl.uniform1i(shProgram.iIsMarker, 1);
    gl.disableVertexAttribArray(shProgram.iAttribNormal);
    gl.disableVertexAttribArray(shProgram.iAttribTangent);
    gl.disableVertexAttribArray(shProgram.iAttribTexCoords);

    gl.bindBuffer(gl.ARRAY_BUFFER, markerBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(markerPos), gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(shProgram.iAttribVertex, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(shProgram.iAttribVertex);

    gl.disable(gl.DEPTH_TEST);
    gl.drawArrays(gl.POINTS, 0, 1);
    gl.enable(gl.DEPTH_TEST);
}

function animate() {
    lightAngle += 0.02;
    if (lightAngle > Math.PI * 2) {
        lightAngle -= Math.PI * 2;
    }
    draw();
    requestAnimationFrame(animate);
}

function updateTextureTransform() {
    let angleDeg = parseFloat(document.getElementById("texAngle").value);
    document.getElementById("angleVal").textContent = angleDeg;
    texAngleRad = deg2rad(angleDeg);
    draw();
}

function updatePivotUI() {
    document.getElementById("uPivotVal").textContent = pivotU.toFixed(2);
    document.getElementById("vPivotVal").textContent = pivotV.toFixed(2);
}

function updateSurface() {
    let uSteps = parseInt(document.getElementById("uGranularity").value, 10);
    let vSteps = parseInt(document.getElementById("vGranularity").value, 10);

    document.getElementById("uValue").textContent = uSteps;
    document.getElementById("vValue").textContent = vSteps;

    let data = {};
    CreateSurfaceData(data, uSteps, vSteps);
    surface.BufferData(data.verticesF32, data.normalsF32, data.tangentsF32, data.indicesU16, data.texcoordsF32);
    draw();
}

// Керування опорною точкою (u0, v0) з клавіатури: A/D - по U, W/S - по V
window.addEventListener("keydown", function(event) {
    const step = 0.02;
    let moved = false;

    switch (event.key.toLowerCase()) {
        case "a":
        case "ф": // На випадок увімкненої української розкладки
            pivotU -= step;
            if (pivotU < 0.0) pivotU += 1.0; // Періодичність по U
            moved = true;
            break;
        case "d":
        case "в":
            pivotU += step;
            if (pivotU > 1.0) pivotU -= 1.0;
            moved = true;
            break;
        case "w":
        case "ц":
            pivotV = Math.min(1.0, pivotV + step);
            moved = true;
            break;
        case "s":
        case "і":
        case "ы":
            pivotV = Math.max(0.0, pivotV - step);
            moved = true;
            break;
    }

    if (moved) {
        updatePivotUI();
        draw();
    }
});

function initGL() {
    let prog = createProgram(gl, vertexShaderSource, fragmentShaderSource);

    shProgram = new ShaderProgram('CGW_Rotation', prog);
    shProgram.Use();

    shProgram.iAttribVertex              = gl.getAttribLocation(prog, "vertex");
    shProgram.iAttribNormal              = gl.getAttribLocation(prog, "normal");
    shProgram.iAttribTangent             = gl.getAttribLocation(prog, "tangent");
    shProgram.iAttribTexCoords           = gl.getAttribLocation(prog, "tex");

    shProgram.iModelViewProjectionMatrix = gl.getUniformLocation(prog, "ModelViewProjectionMatrix");
    shProgram.iModelViewMatrix           = gl.getUniformLocation(prog, "ModelViewMatrix");
    shProgram.iNormalMatrix              = gl.getUniformLocation(prog, "NormalMatrix");
    shProgram.iLightPosition             = gl.getUniformLocation(prog, "lightPosition");

    shProgram.iPivotPoint                = gl.getUniformLocation(prog, "pivotPoint");
    shProgram.iTexRotation               = gl.getUniformLocation(prog, "texRotation");
    shProgram.iIsMarker                  = gl.getUniformLocation(prog, "isMarker");

    shProgram.iTMU0                      = gl.getUniformLocation(prog, "iTMU0");
    shProgram.iTMU1                      = gl.getUniformLocation(prog, "iTMU1");
    shProgram.iTMU2                      = gl.getUniformLocation(prog, "iTMU2");

    markerBuffer = gl.createBuffer();

    let uSteps = parseInt(document.getElementById("uGranularity").value, 10);
    let vSteps = parseInt(document.getElementById("vGranularity").value, 10);

    let data = {};
    CreateSurfaceData(data, uSteps, vSteps);

    surface = new Model('Surface');
    surface.BufferData(data.verticesF32, data.normalsF32, data.tangentsF32, data.indicesU16, data.texcoordsF32);

    surface.idTextureDiffuse  = LoadTexture("./textures/diffuse.jpg");
    surface.idTextureSpecular = LoadTexture("./textures/specular-3.jpg");
    surface.idTextureNormal   = LoadTexture("./textures/normal.jpg");

    gl.enable(gl.DEPTH_TEST);
}

function createProgram(gl, vShader, fShader) {
    let vsh = gl.createShader(gl.VERTEX_SHADER);
    gl.shaderSource(vsh, vShader);
    gl.compileShader(vsh);
    if (!gl.getShaderParameter(vsh, gl.COMPILE_STATUS)) {
        throw new Error("Error in vertex shader:  " + gl.getShaderInfoLog(vsh));
    }
    let fsh = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fsh, fShader);
    gl.compileShader(fsh);
    if (!gl.getShaderParameter(fsh, gl.COMPILE_STATUS)) {
        throw new Error("Error in fragment shader:  " + gl.getShaderInfoLog(fsh));
    }
    let prog = gl.createProgram();
    gl.attachShader(prog, vsh);
    gl.attachShader(prog, fsh);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        throw new Error("Link error in program:  " + gl.getProgramInfoLog(prog));
    }
    return prog;
}

function init() {
    let canvas;
    try {
        canvas = document.getElementById("webglcanvas");
        gl = canvas.getContext("webgl");
        if (!gl) {
            throw "Browser does not support WebGL";
        }
    } catch (e) {
        document.getElementById("canvas-holder").innerHTML =
            "<p>Sorry, could not get a WebGL graphics context.</p>";
        return;
    }
    try {
        initGL();
    } catch (e) {
        document.getElementById("canvas-holder").innerHTML =
            "<p>Sorry, could not initialize the WebGL graphics context: " + e + "</p>";
        return;
    }

    spaceball = new TrackballRotator(canvas, draw, 0);
    updatePivotUI();

    animate();
}