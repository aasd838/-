const GardenArt = {
  stages:GardenStage.thresholds,
  labels:GardenStage.labels,
  species:['نخلة','سنط','سدر','تبلدي'],
  speciesV1(id) {
    let h=2166136261;
    for (const c of id) h=Math.imul(h^c.charCodeAt(0),16777619);
    return h&3;
  },
  stage(n) {return GardenStage.index(n);},
  soil:'<path class="garden-soil" d="M8 61q16-6 36-6t36 6m-57 4h42"/>',
  // All silhouettes share a virtual 88 by 70 box and sit on the same soil.
  // Canopy shapes are distinct without colour; size, root and branch count
  // distinguish successive stages within a species.
  crowns:[
    'M44 25C32 12 19 11 6 21c15-3 24 2 36 8C35 13 37 7 43 3c0 9 4 15 4 23 5-10 18-16 31-12-13 3-21 9-30 15 11-6 23-4 30 4-11-4-20-4-31 1-12-5-20-3-30 1 6-8 14-11 27-10Z',
    'M5 28c3-7 9-9 16-8 1-6 9-9 17-7 4-8 18-6 21-1 10-3 17 3 18 7 6 0 10 4 9 8-5 6-17 5-23 3-7 4-15 2-20-1-7 4-17 4-23 1-7 3-12 2-15-2Z',
    'M13 30c-6-7-2-16 7-17 2-9 12-11 20-7 6-7 18-5 22 3 10-2 19 7 14 16 6 7-3 16-13 13-6 6-16 5-20 0-7 7-17 6-21 0-7 1-11-3-9-8Z',
    'M8 27c-2-4 4-9 13-6 0-6 8-10 15-7 2-7 10-9 17-5 7-3 13 2 13 7 10-1 16 3 15 8-2 6-15 8-20 4-4 6-13 7-18 2-4 6-14 6-18 2-8 5-15 1-17-5Z'
  ],
  light:[
    'M44 27C31 19 22 18 13 23c14-1 20 4 31 8-6-10-6-18-1-23 0 8 4 15 4 20 6-7 15-13 25-12-11 4-18 10-24 15 9-4 17-2 24 2-9-2-16-1-25 3Z',
    'M10 28c5-5 11-7 17-5 4-5 10-5 16-3 6-5 13-6 18-1 7-2 13 2 16 6-7 3-12 2-19 0-6 3-13 5-19 1-10 3-17-1-29 2Z',
    'M16 25c-2-6 5-10 10-8 2-6 8-6 15-3 6-5 13-4 18 2 8-1 12 2 12 8 0 6-9 7-13 4-4 4-10 4-15 1-7 4-14 4-16 0-5 2-11 0-11-4Z',
    'M11 27c0-3 5-4 12-3 3-4 10-4 15-3 3-4 10-6 15-2 5-2 11 0 12 5 6-2 12 0 14 2-5 4-12 3-18 1-5 4-12 2-16-1-4 3-11 3-17 1-6 2-14 2-17 0Z'
  ],
  trunks:[
    'M40 58c5-14 6-23 4-32l5-1c2 11 1 23-4 33Z',
    'M40 58l1-15-12-13 4-2 11 10 12-12 4 3-12 15 2 14Z',
    'M40 58l1-12-13-11 3-4 12 9 2-13 4 1 1 12 10-7 3 3-13 11 1 11Z',
    'M33 58c5-9 4-16 3-22l-13-8 4-3 13 8 5-12 4 1-1 11 14-9 3 4-14 11c-1 6 1 12 5 19Z'
  ],
  accents:[[20,24,32,21,40,13,50,17,63,20,68,29],[19,23,29,18,40,19,49,13,61,17,72,22],[20,25,28,16,39,15,50,11,61,18,68,27],[18,26,27,23,37,19,49,14,60,23,71,24]],
  symbol(id,body) {return `<symbol id="${id}" viewBox="0 0 88 70">${this.soil}<g class="garden-silhouette">${body}</g></symbol>`;},
  canopy(species) {return `<path class="garden-canopy" d="${this.crowns[species]}"/><path class="garden-canopy-light" d="${this.light[species]}"/>`;},
  leaves(species,n) {
    const xy=this.accents[species];
    return Array.from({length:n},(_,i)=>{
      const x=xy[2*i], y=xy[2*i+1]+(i%2===0?10:-4);
      return `<path class="garden-accent" style="opacity:var(--garden-leaf-${i+1},1)" d="M${x-5} ${y+1}q4-6 10-2q-3 6-10 2Z"/>`;
    }).join('');
  },
  sprite() {
    const legacy='<path class="garden-stem" d="M44 57V34q0-17 14-21"/><path class="garden-leaf" d="M44 36C25 37 17 26 17 14c15 0 26 7 27 22Zm1-8C47 13 60 7 74 9c-2 13-14 21-29 19Z"/>';
    let art=this.symbol('gardenLegacy',legacy)+this.symbol('gardenGrowth0','<ellipse class="garden-canopy" cx="44" cy="52" rx="6.7" ry="4.4" transform="rotate(-27 44 52)"/>')+
      this.symbol('gardenGrowth1','<path class="garden-stem" d="M44 57q2-9 1-16"/><path class="garden-canopy garden-sprout-left" d="M45 48c-10 1-14-6-15-12 9 0 15 5 15 12Z"/><path class="garden-canopy" d="M45 43c1-7 7-12 14-12-1 8-7 12-14 12Z"/>')+
      this.symbol('gardenCycleEnd','<path class="garden-cycle-arc" d="M59 32a17 17 0 1 0-7 13"/><path class="garden-cycle-arc" d="M50 38l7 4"/>');
    for (let s=0;s<this.species.length;s++) {
      const trunk=`<path class="garden-trunk" d="${this.trunks[s]}"/>`;
      const group=(transform,content)=>`<g transform="${transform}">${content}</g>`;
      const foliage=this.canopy(s)+this.leaves(s,6);
      art+=this.symbol(`gardenGrowth${s}-2`,group('translate(22 26) scale(.5 .55)',trunk+foliage));
      art+=this.symbol(`gardenGrowth${s}-3`,group('translate(14 12) scale(.68 .8)',trunk+foliage));
      art+=this.symbol(`gardenGrowth${s}-4`,group('translate(6 8) scale(.87 .87)',trunk+foliage));
      art+=this.symbol(`gardenGrowth${s}-5`,'<path class="garden-roots" d="M31 57q8-5 12-8m4 2q9 5 14 6"/>'+group('translate(0 12) scale(1 .72)',this.canopy(s))+trunk+foliage);
    }
    return `<svg width="0" height="0" class="garden-sprite" aria-hidden="true" focusable="false">${art}</svg>`;
  },
  draw(species=null,stage=0,loss=0,ended=false) {
    const symbol=species===null?'gardenLegacy':ended?'gardenCycleEnd':stage<2?`gardenGrowth${stage}`:`gardenGrowth${species}-${stage}`;
    return `<svg class="garden-art" viewBox="0 0 88 70" aria-hidden="true" focusable="false"${species===null?'':` data-garden-species="${species}" data-garden-loss="${loss}" data-garden-stage="${stage}"${ended?' data-garden-ended':''}`}><use href="#${symbol}"/></svg>`;
  }
};
