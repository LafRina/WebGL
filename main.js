'use strict';

let gl;                         // The webgl context.
let surface;                    // A surface model
let shProgram;                  // A shader program
let spaceball;                  // A SimpleRotator object that lets the user rotate the view by mouse.
let lightAngle = 0.0;           // Поточний кут обертання джерела світла

// Constructor
function ShaderProgram(name, program) {
    this.name = name;
    this.prog = program;

    this.iAttribVertex = -1;
    this.iAttribNormal = -1;

    this.iModelViewMatrix = -1;
    this.iModelViewProjectionMatrix = -1;
    this.iNormalMatrix = -1;
    this.iLightPosition = -1;

    this.Use = function() {
        gl.useProgram(this.prog);
    };
}

// Допоміжна функція для обчислення NormalMatrix (3x3 з 4x4 ModelViewMatrix)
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

    /* Set the values of the projection transformation */
    let projection = m4.perspective(Math.PI / 8, 1, 5, 16);

    /* Get the view matrix from the SimpleRotator object */
    let modelView = spaceball.getViewMatrix();

    let rotateToPointZero = m4.axisRotation([0.707, 0.707, 0], 0.7);
    let translateToPointZero = m4.translation(0, 0, -10);

    let matAccum0 = m4.multiply(rotateToPointZero, modelView);
    let matAccum1 = m4.multiply(translateToPointZero, matAccum0); // Повна ModelViewMatrix

    /* Multiply the projection matrix times the modelview matrix */
    let modelViewProjection = m4.multiply(projection, matAccum1);

    // Матриця нормалей
    let normalMatrix = getNormalMatrix3(matAccum1);

    gl.uniformMatrix4fv(shProgram.iModelViewMatrix, false, matAccum1);
    gl.uniformMatrix4fv(shProgram.iModelViewProjectionMatrix, false, modelViewProjection);
    gl.uniformMatrix3fv(shProgram.iNormalMatrix, false, normalMatrix);

    // Обертання точкового джерела світла по колу навколо поверхні
    let lightRadius = 3.0;
    let lightWorld = [
        lightRadius * Math.cos(lightAngle),
        lightRadius * Math.sin(lightAngle),
        1.8
    ];

    // Множимо координати джерела світла на ModelViewMatrix перед передачею в GPU
    let lightView = m4.transformPoint(matAccum1, lightWorld);
    gl.uniform3fv(shProgram.iLightPosition, [lightView[0], lightView[1], lightView[2]]);

    surface.Draw();
}

// Цикл анімації для безперервного обертання світла
function animate() {
    lightAngle += 0.02;
    if (lightAngle > Math.PI * 2) {
        lightAngle -= Math.PI * 2;
    }
    draw();
    requestAnimationFrame(animate);
}

// Оновлення сітки при зміні повзунків U та V
function updateSurface() {
    let uSteps = parseInt(document.getElementById("uGranularity").value, 10);
    let vSteps = parseInt(document.getElementById("vGranularity").value, 10);

    document.getElementById("uValue").textContent = uSteps;
    document.getElementById("vValue").textContent = vSteps;

    let data = {};
    CreateSurfaceData(data, uSteps, vSteps);
    surface.BufferData(data.verticesF32, data.normalsF32, data.indicesU16);
    draw();
}

/* Initialize the WebGL context. Called from init() */
function initGL() {
    let prog = createProgram(gl, vertexShaderSource, fragmentShaderSource);

    shProgram = new ShaderProgram('Gouraud', prog);
    shProgram.Use();

    shProgram.iAttribVertex              = gl.getAttribLocation(prog, "vertex");
    shProgram.iAttribNormal              = gl.getAttribLocation(prog, "normal");
    shProgram.iModelViewMatrix           = gl.getUniformLocation(prog, "ModelViewMatrix");
    shProgram.iModelViewProjectionMatrix = gl.getUniformLocation(prog, "ModelViewProjectionMatrix");
    shProgram.iNormalMatrix              = gl.getUniformLocation(prog, "NormalMatrix");
    shProgram.iLightPosition             = gl.getUniformLocation(prog, "lightPosition");

    let uSteps = parseInt(document.getElementById("uGranularity").value, 10);
    let vSteps = parseInt(document.getElementById("vGranularity").value, 10);

    let data = {};
    CreateSurfaceData(data, uSteps, vSteps);

    surface = new Model('Surface');
    surface.BufferData(data.verticesF32, data.normalsF32, data.indicesU16);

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

    animate();
}