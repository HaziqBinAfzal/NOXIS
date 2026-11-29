import {
    useEffect,
    useMemo,
    useRef,
    Component,
    type ReactNode
} from "react";

import { Canvas, useFrame } from "@react-three/fiber";

import * as THREE from "three";

const vertexShader = `
uniform float uTime;
uniform float uPixelRatio;
uniform float uEnergy;

attribute float aSeed;

varying float vLight;
varying float vSeed;

void main() {

    vec3 p = position;

    float wave = sin(
        p.y * 5.0
        + p.x * 3.0
        + uTime * 0.55
        + aSeed * 2.0
    );

    p += normalize(p) * wave * 0.035 * uEnergy;

    float angle = p.y * 0.18
        + sin(uTime * 0.22) * 0.13;

    mat2 rotation = mat2(
        cos(angle), -sin(angle),
        sin(angle), cos(angle)
    );

    p.xz = rotation * p.xz;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);

    gl_Position = projectionMatrix * mv;

    gl_PointSize = clamp(
        (1.0 + aSeed * 1.2)
        * uPixelRatio
        * (4.5 / max(1.0, -mv.z)),
        0.8,
        3.0
    );

    vLight = 0.18
        + aSeed * 0.62
        + wave * 0.08;

    vSeed = aSeed;
}
`;

const fragmentShader = `
varying float vLight;
varying float vSeed;

void main() {

    float d = length(gl_PointCoord - vec2(0.5));

    float alpha = 1.0 - smoothstep(0.12, 0.5, d);

    if(alpha < 0.01) discard;

    vec3 color = vec3(
        0.72 + vSeed * 0.25
    );

    gl_FragColor = vec4(
        color,
        alpha * vLight
    );
}
`;

function Sculpture({
    active,
    reduced
}: {
    active: boolean;
    reduced: boolean;
}) {

    const group = useRef<THREE.Group>(null);

    const material = useRef<THREE.ShaderMaterial>(null);

    const geometry = useMemo(() => {

        const count = 22000;

        const positions = new Float32Array(count * 3);
        const seeds = new Float32Array(count);

        const golden = Math.PI * (3 - Math.sqrt(5));

        for (let i = 0; i < count; i++) {

            const y = 1 - (i / (count - 1)) * 2;

            const radius = Math.sqrt(
                Math.max(0, 1 - y * y)
            );

            const theta = golden * i;

            const band =
                1
                + Math.sin(theta * 0.035 + y * 12) * 0.08
                + Math.cos(y * 22) * 0.035;

            const r = 1.42 * band;

            positions[i * 3] =
                Math.cos(theta) * radius * r;

            positions[i * 3 + 1] = y * 1.65;

            positions[i * 3 + 2] =
                Math.sin(theta) * radius * r;

            seeds[i] =
                ((i * 16807) % 2147483647)
                / 2147483647;

            seeds[i] = (seeds[i] * 1597) % 1;
        }

        const g = new THREE.BufferGeometry();

        g.setAttribute(
            "position",
            new THREE.BufferAttribute(positions, 3)
        );

        g.setAttribute(
            "aSeed",
            new THREE.BufferAttribute(seeds, 1)
        );

        return g;

    }, []);

    useEffect(() => {
        return () => geometry.dispose();
    }, [geometry]);

    const uniforms = useMemo(() => ({
        uTime: { value: 0 },
        uPixelRatio: { value: 1 },
        uEnergy: { value: 1 }
    }), []);

    useFrame((state, delta) => {

        if (!group.current || !material.current) return;

        const t = reduced ? 0 : state.clock.elapsedTime;

        material.current.uniforms.uTime.value = t;

        material.current.uniforms.uPixelRatio.value =
            state.gl.getPixelRatio();

        material.current.uniforms.uEnergy.value =
            THREE.MathUtils.lerp(
                material.current.uniforms.uEnergy.value,
                active ? 1.7 : 0.65,
                1 - Math.exp(-delta * 3)
            );

        const targetX = reduced
            ? 0
            : state.pointer.y * 0.18;

        const targetY = reduced
            ? 0
            : state.pointer.x * 0.25 + t * 0.055;

        group.current.rotation.x =
            THREE.MathUtils.lerp(
                group.current.rotation.x,
                targetX,
                1 - Math.exp(-delta * 2)
            );

        group.current.rotation.y =
            THREE.MathUtils.lerp(
                group.current.rotation.y,
                targetY,
                1 - Math.exp(-delta * 2)
            );
    });

    return (
        <group ref={group}>
            <points geometry={geometry}>
                <shaderMaterial
                    ref={material}
                    uniforms={uniforms}
                    vertexShader={vertexShader}
                    fragmentShader={fragmentShader}
                    transparent
                    depthWrite={false}
                    blending={THREE.AdditiveBlending}
                />
            </points>

            {[1.88, 2.02, 2.16].map((r, i) => (
                <mesh
                    key={r}
                    rotation={[
                        Math.PI / 2 + i * 0.23,
                        i * 0.4,
                        0
                    ]}
                >
                    <torusGeometry
                        args={[r, 0.0018, 3, 180]}
                    />
                    <meshBasicMaterial
                        color="#777777"
                        transparent
                        opacity={0.2 - i * 0.035}
                    />
                </mesh>
            ))}
        </group>
    );
}

class SpatialBoundary extends Component<
    {children: ReactNode},
    {failed: boolean}
> {
    state = {failed: false};

    static getDerivedStateFromError() {
        return {failed: true};
    }

    render() {
        return this.state.failed
            ? <Fallback />
            : this.props.children;
    }
}

function Fallback() {
    return (
        <div className="spatial-fallback">
            <div className="fallback-orbit"/>
            <div className="fallback-orbit second"/>
            <div className="fallback-core"/>
            <span>SPATIAL FALLBACK</span>
        </div>
    );
}

export default function Monolith({
    active = false,
    reduced = false
}: {
    active?: boolean;
    reduced?: boolean;
}) {
    return (
        <div
            className="spatial"
            aria-label="Illustrative interactive intelligence sculpture"
        >
            <SpatialBoundary>
                <Canvas
                    camera={{
                        position: [0, 0, 5.7],
                        fov: 44
                    }}
                    dpr={[1, 1.5]}
                    frameloop={reduced ? "demand" : "always"}
                    fallback={<Fallback />}
                    gl={{
                        antialias: true,
                        alpha: true,
                        powerPreference: "high-performance"
                    }}
                >
                    <Sculpture
                        active={active}
                        reduced={reduced}
                    />
                </Canvas>
            </SpatialBoundary>
        </div>
    );
}
