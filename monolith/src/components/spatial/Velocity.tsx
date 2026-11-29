import {useEffect,useRef} from "react";
import * as THREE from "three";

export default function Velocity({
    reduced=false
}:{
    reduced?:boolean;
}){

    const host=useRef<HTMLDivElement>(null);

    useEffect(()=>{

        const element=host.current;

        if(!element)return;

        let renderer:THREE.WebGLRenderer;

        try{
            renderer=new THREE.WebGLRenderer({
                alpha:false,
                antialias:true,
                powerPreference:"high-performance"
            });
        }catch{
            element.classList.add("velocity-fallback");
            return;
        }

        renderer.setPixelRatio(
            Math.min(window.devicePixelRatio,1.5)
        );

        renderer.setClearColor(0x000000,1);

        element.appendChild(renderer.domElement);

        const scene=new THREE.Scene();

        const camera=new THREE.Camera();

        const uniforms={
            uTime:{value:0},
            uResolution:{
                value:new THREE.Vector2(1,1)
            },
            uMouse:{
                value:new THREE.Vector2(.5,.5)
            },
            uEnergy:{value:0}
        };

        const material=new THREE.ShaderMaterial({

            uniforms,

            vertexShader:`
                void main(){
                    gl_Position=vec4(position.xy,0.,1.);
                }
            `,

            fragmentShader:`
                precision highp float;

                uniform float uTime;
                uniform vec2 uResolution;
                uniform vec2 uMouse;
                uniform float uEnergy;

                float hash(float n){
                    return fract(sin(n*127.1)*43758.5453);
                }

                void main(){

                    vec2 uv=gl_FragCoord.xy/uResolution;

                    float t=uTime;

                    vec2 p=uv;

                    float cursorDistance=
                        length((uv-uMouse)*vec2(1.5,1.));

                    float distortion=
                        exp(-cursorDistance*7.)
                        *sin(p.x*13.-t*4.)
                        *.065;

                    p.y+=distortion;

                    float light=0.;

                    for(int i=0;i<96;i++){

                        float id=float(i);

                        float seed=hash(id+7.);

                        float depth=hash(id+41.);

                        float speed=.7+depth*1.8;

                        float spread=(seed-.5)*.52;

                        float center=
                            .38
                            +spread
                            +p.x*.24
                            +sin(
                                p.x*5.5
                                +seed*2.5
                                -t*.55
                            )*.095
                            +sin(
                                p.x*12.
                                +seed*6.
                                -t*.9
                            )*.035;

                        center+=
                            uEnergy*.045
                            *sin(p.x*8.+id*.1+t);

                        float d=abs(p.y-center);

                        float width=
                            .00035+depth*.0007;

                        float line=exp(-d/width);

                        float phase=fract(
                            p.x*2.8
                            -t*speed*.25
                            +hash(id+91.)
                        );

                        float pulse=
                            pow(
                                max(
                                    0.,
                                    sin(phase*6.283185)
                                ),
                                18.
                            );

                        float glow=exp(
                            -d/(width*7.)
                        );

                        light+=
                            line*(.07+depth*.14)
                            +line*pulse*.65
                            +glow*pulse*.027;
                    }

                    float fade=
                        smoothstep(.08,.65,uv.x);

                    float edge=
                        smoothstep(.02,.16,uv.y)
                        *(1.-smoothstep(.83,1.,uv.y));

                    light*=edge;

                    light*=.28+fade*.95;

                    float color=1.-exp(-light*.9);

                    gl_FragColor=vec4(
                        vec3(color),
                        1.
                    );
                }
            `

        });

        const geometry=new THREE.PlaneGeometry(2,2);

        const plane=new THREE.Mesh(
            geometry,material
        );

        scene.add(plane);

        const target=new THREE.Vector2(.5,.5);

        let energy=0;
        let speed=0;
        let time=0;
        let frame=0;
        let last=performance.now();

        const resize=()=>{

            const w=Math.max(1,element.clientWidth);
            const h=Math.max(1,element.clientHeight);

            renderer.setSize(w,h,false);

            renderer.getDrawingBufferSize(
                uniforms.uResolution.value
            );

            if(reduced){
                renderer.render(scene,camera);
            }
        };

        const observer=new ResizeObserver(resize);

        observer.observe(element);

        resize();

        function move(e:PointerEvent){

            const rect=element!.getBoundingClientRect();

            target.set(
                (e.clientX-rect.left)/rect.width,
                1-(e.clientY-rect.top)/rect.height
            );

            energy=e.target instanceof Element
                &&e.target.closest(".velocity-module")
                ?1:0;
        }

        function leave(){

            target.set(.5,.5);
            energy=0;
        }

        function render(now:number){

            const dt=Math.min(
                (now-last)/1000,.05
            );

            last=now;

            const ease=1-Math.exp(-dt*5);

            uniforms.uMouse.value.lerp(
                target,ease
            );

            uniforms.uEnergy.value+=
                (
                    energy-uniforms.uEnergy.value
                )*ease;

            speed+=(
                energy-speed
            )*ease;

            time+=dt*(2.5+speed*2.6);

            uniforms.uTime.value=
                reduced?0:time;

            renderer.render(scene,camera);

            if(!reduced){
                frame=requestAnimationFrame(render);
            }
        }

        if(!reduced){

            window.addEventListener(
                "pointermove",move
            );

            document.documentElement.addEventListener(
                "pointerleave",leave
            );
        }

        render(performance.now());

        return ()=>{

            cancelAnimationFrame(frame);

            observer.disconnect();

            window.removeEventListener(
                "pointermove",move
            );

            document.documentElement.removeEventListener(
                "pointerleave",leave
            );

            geometry.dispose();
            material.dispose();

            renderer.dispose();

            renderer.domElement.remove();
        };

    },[reduced]);

    return <div
        ref={host}
        className="velocity-field"
        aria-hidden="true"
    />;
}
