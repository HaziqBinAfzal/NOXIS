import {
    Component,
    useRef,
    type ReactNode
} from "react";

import {
    Canvas,
    useFrame
} from "@react-three/fiber";

import {
    Environment,
    Lightformer
} from "@react-three/drei";

import * as THREE from "three";

function Object({
    active,
    reduced
}: {
    active: boolean;
    reduced: boolean;
}) {

    const ref = useRef<THREE.Group>(null);

    useFrame((state, delta) => {

        if (!ref.current) return;

        const time = reduced
            ? 0
            : state.clock.elapsedTime;

        const factor = 1 - Math.exp(-delta * 3);

        const x = reduced
            ? 0.25
            : 0.25 + state.pointer.y * 0.22;

        const y = reduced
            ? 0.4
            : time * 0.095 + state.pointer.x * 0.4;

        ref.current.rotation.x =
            THREE.MathUtils.lerp(
                ref.current.rotation.x,
                x,
                factor
            );

        ref.current.rotation.y =
            THREE.MathUtils.lerp(
                ref.current.rotation.y,
                y,
                factor
            );

        ref.current.position.y =
            reduced
                ? 0
                : Math.sin(time * 0.65) * 0.065;

        const scale = active ? 1.045 : 1;

        ref.current.scale.lerp(
            new THREE.Vector3(scale,scale,scale),
            factor
        );
    });

    return (
        <group ref={ref} rotation={[0.25,0.4,-0.15]}>

            <mesh>
                <torusKnotGeometry
                    args={[1.02,0.32,256,48,2,3]}
                />
                <meshStandardMaterial
                    color="#343434"
                    metalness={0.98}
                    roughness={0.24}
                    envMapIntensity={1.3}
                />
            </mesh>

            <mesh rotation={[0.6,0.2,0.85]}>
                <torusGeometry
                    args={[1.72,0.018,12,220]}
                />
                <meshStandardMaterial
                    color="#a9a9a9"
                    metalness={1}
                    roughness={0.2}
                />
            </mesh>

            <mesh rotation={[1.1,0.8,-0.4]}>
                <torusGeometry
                    args={[1.87,0.009,8,220]}
                />
                <meshStandardMaterial
                    color="#777777"
                    metalness={0.9}
                    roughness={0.25}
                />
            </mesh>

        </group>
    );
}

function Studio() {

    return (
        <Environment
            resolution={128}
            frames={1}
        >
            <Lightformer
                intensity={5}
                color="white"
                position={[-3,4,4]}
                scale={[2,7,1]}
                target={[0,0,0]}
            />

            <Lightformer
                intensity={3}
                color="white"
                position={[4,1,1]}
                scale={[1,6,1]}
                target={[0,0,0]}
            />

            <Lightformer
                intensity={2}
                color="#bcbcbc"
                position={[0,-3,2]}
                scale={[5,1,1]}
                target={[0,0,0]}
            />

            <Lightformer
                intensity={1.5}
                color="white"
                position={[1,1,-5]}
                scale={[3,5,1]}
                target={[0,0,0]}
            />
        </Environment>
    );
}

function Fallback() {

    return (
        <svg
            viewBox="0 0 500 400"
            className="black-sculpture-fallback"
            aria-hidden="true"
        >
            <defs>
                <linearGradient
                    id="titanium"
                    x1="0" y1="0"
                    x2="1" y2="1"
                >
                    <stop offset="0" stopColor="#101010"/>
                    <stop offset=".3" stopColor="#a0a0a0"/>
                    <stop offset=".48" stopColor="#282828"/>
                    <stop offset=".7" stopColor="#656565"/>
                    <stop offset="1" stopColor="#0a0a0a"/>
                </linearGradient>
            </defs>

            <g transform="translate(250 200)">
                <ellipse
                    rx="130"
                    ry="70"
                    transform="rotate(-38)"
                    fill="none"
                    stroke="url(#titanium)"
                    strokeWidth="45"
                />

                <ellipse
                    rx="130"
                    ry="70"
                    transform="rotate(42)"
                    fill="none"
                    stroke="url(#titanium)"
                    strokeWidth="35"
                />

                <ellipse
                    rx="160"
                    ry="150"
                    transform="rotate(-20)"
                    fill="none"
                    stroke="#444"
                    strokeWidth="1"
                />
            </g>
        </svg>
    );
}

class Boundary extends Component<
    {children: ReactNode},
    {failed: boolean}
> {

    state = {failed: false};

    static getDerivedStateFromError() {
        return {failed: true};
    }

    render() {
        return this.state.failed
            ? <Fallback/>
            : this.props.children;
    }
}

export default function BlackSculpture({
    active = false,
    reduced = false
}: {
    active?: boolean;
    reduced?: boolean;
}) {

    return (
        <div className="black-sculpture">

            <Boundary>

                <Canvas
                    camera={{
                        position: [0,0,6.7],
                        fov: 42
                    }}
                    dpr={[1,1.5]}
                    frameloop={
                        reduced ? "demand" : "always"
                    }
                    gl={{
                        alpha: true,
                        antialias: true,
                        powerPreference:
                            "high-performance"
                    }}
                    fallback={<Fallback/>}
                >

                    <ambientLight intensity={0.15}/>

                    <directionalLight
                        position={[3,5,4]}
                        intensity={1.5}
                        color="white"
                    />

                    <Studio/>

                    <Object
                        active={active}
                        reduced={reduced}
                    />

                </Canvas>

            </Boundary>

        </div>
    );
}
