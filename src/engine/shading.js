// Cheaper equivalents of Three's lighting, tuned for flat-faced worlds without a GPU.
import * as THREE from 'three';

// 4-tap bilinear shadow filter: smooth edges for a fraction of PCFSoft's cost.
const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
const basic = 'shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );';
if (!chunk.includes(basic)) throw new Error('Three.js changed its shadow shader: update src/engine/shading.js');
THREE.ShaderChunk.shadowmap_pars_fragment = chunk.replace(basic, `
  vec2 stx = shadowCoord.xy * shadowMapSize - 0.5;
  vec2 sfr = fract( stx );
  vec2 sb = ( floor( stx ) + 0.5 ) / shadowMapSize;
  vec2 so = 1.0 / shadowMapSize;
  shadow = mix(
    mix( texture2DCompare( shadowMap, sb, shadowCoord.z ), texture2DCompare( shadowMap, sb + vec2( so.x, 0.0 ), shadowCoord.z ), sfr.x ),
    mix( texture2DCompare( shadowMap, sb + vec2( 0.0, so.y ), shadowCoord.z ), texture2DCompare( shadowMap, sb + so, shadowCoord.z ), sfr.x ),
    sfr.y );`);

// Lambert material that lights per vertex (exact for flat faces); shadows and lamps stay per pixel.
export const worldMaterial = () => new THREE.ShaderMaterial({
  lights: true, fog: true, vertexColors: true,
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog]),
  vertexShader: `
    #include <common>
    #include <color_pars_vertex>
    #include <fog_pars_vertex>
    #include <lights_pars_begin>
    #include <shadowmap_pars_vertex>
    varying vec3 vAmb; varying vec3 vSun; varying vec3 vN; varying vec3 vP;
    void main() {
      #include <color_vertex>
      #include <beginnormal_vertex>
      #include <defaultnormal_vertex>
      #include <begin_vertex>
      #include <project_vertex>
      #include <worldpos_vertex>
      #include <shadowmap_vertex>
      #include <fog_vertex>
      vN = normalize( transformedNormal );
      vP = mvPosition.xyz;
      vAmb = getHemisphereLightIrradiance( hemisphereLights[ 0 ], vN );
      vSun = directionalLights[ 0 ].color * max( dot( vN, directionalLights[ 0 ].direction ), 0.0 );
    }`,
  fragmentShader: `
    #include <common>
    #include <packing>
    #include <color_pars_fragment>
    #include <fog_pars_fragment>
    #include <lights_pars_begin>
    #include <shadowmap_pars_fragment>
    varying vec3 vAmb; varying vec3 vSun; varying vec3 vN; varying vec3 vP;
    void main() {
      vec3 lit = vAmb;
      #ifdef USE_SHADOWMAP
        if ( vSun.r + vSun.g + vSun.b > 0.001 ) {
          DirectionalLightShadow s = directionalLightShadows[ 0 ];
          lit += vSun * ( receiveShadow ? getShadow( directionalShadowMap[ 0 ], s.shadowMapSize, s.shadowIntensity, s.shadowBias, s.shadowRadius, vDirectionalShadowCoord[ 0 ] ) : 1.0 );
        }
      #else
        lit += vSun;
      #endif
      #if NUM_POINT_LIGHTS > 0
        IncidentLight lamp;
        getPointLightInfo( pointLights[ 0 ], vP, lamp );
        lit += lamp.color * max( dot( normalize( vN ), lamp.direction ), 0.0 );
      #endif
      gl_FragColor = vec4( vColor * RECIPROCAL_PI * lit, 1.0 );
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`,
});
