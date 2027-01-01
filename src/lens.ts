import * as T from 'three'

// Through the long lens the striker stays in focus as the distance to the stands grows.
// The focal plane is evaluated in camera space so the grass blurs progressively too.
export class Lens {
  target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    samples: 4,
  })
  screen = new T.Scene()
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  size = new T.Vector2()
  uniforms = {
    image: { value: this.target.texture },
    depth: { value: this.target.depthTexture },
    px: { value: new T.Vector2() },
    focus: { value: 3 },
    clipping: { value: new T.Vector2() },
  }
  constructor() {
    this.screen.add(
      new T.Mesh(
        new T.PlaneGeometry(2, 2),
        new T.ShaderMaterial({
          depthTest: false,
          depthWrite: false,
          uniforms: this.uniforms,
          vertexShader: `
        varying vec2 vUv;
        void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}`,
          fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D image,depth;
        uniform vec2 px,clipping;
        uniform float focus;
        void main(){
          float z=texture2D(depth,vUv).x;
          float d=clipping.x*clipping.y/(clipping.y-z*(clipping.y-clipping.x));
          float blur=smoothstep(.12,1.65,abs(focus/d-1.)*1.7);
          vec3 col=texture2D(image,vUv).rgb;
          if(blur>.01){
            vec2 delta=vec2(1.,0.);
            float total=1.;
            for(int i=1;i<=16;i++){
              delta=mat2(-.73737,.67549,-.67549,-.73737)*delta;
              vec2 at=vUv+px*delta*sqrt(float(i))*(1.9*blur);
              vec3 value=texture2D(image,at).rgb;
              // Keep sharp foreground edges from bleeding into the blurred crowd.
              float layer=smoothstep(-.0017,-.00015,texture2D(depth,at).x-z);
              float weight=layer*(1.+2.5*pow(max(value.r,max(value.g,value.b)),3.));
              col+=value*weight;
              total+=weight;
            }
            col/=total;
          }
          vec2 offset=vUv-.5;
          col*=1.02-.52*dot(offset,offset);
          col=mix(vec3(dot(col,vec3(.2126,.7152,.0722))),col,1.055);
          col+=vec3(.003,.008,.016)*(1.-col);
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`,
        }),
      ),
    )
  }
  draw(gl: T.WebGLRenderer, scene: T.Scene, cam: T.PerspectiveCamera, target: T.Vector3) {
    const previous = gl.shadowMap.enabled
    gl.shadowMap.enabled = true
    gl.getDrawingBufferSize(this.size)
    const scale = Math.min(1, 1600 / this.size.x, 1440 / this.size.y)
    const w = Math.round(scale * this.size.x),
      h = Math.round(scale * this.size.y)
    this.target.setSize(w, h)
    cam.updateMatrixWorld()
    this.uniforms.focus.value = -target.applyMatrix4(cam.matrixWorldInverse).z
    this.uniforms.px.value.set(h / 740 / w, 1 / 740)
    this.uniforms.clipping.value.set(cam.near, cam.far)
    gl.setRenderTarget(this.target)
    gl.render(scene, cam)
    gl.setRenderTarget(null)
    gl.shadowMap.enabled = previous
    gl.info.autoReset = false
    gl.render(this.screen, this.camera)
    gl.info.autoReset = true
  }
}
