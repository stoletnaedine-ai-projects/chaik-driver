'use strict';

const BlockArt = (() => {
  const needleColors = [0x496d46, 0x4f7345, 0x486e4e];
  const birchColors = [0x78984a, 0x809e4d, 0x72974c];

  function tree(box, x, y, z, size, pine) {
    // Use a local voxel grid so every tree has a stepped silhouette at any size.
    const unit = size / 16;
    const seed = Math.abs(Math.floor(x * 17 + z * 37));
    const side = seed % 2 ? 1 : -1;
    const near = x > -52 && x < 86 && z > -32 && z < 235;
    const put = (dx, dy, dz, w, h, l, color) =>
      box(x + dx * unit, y + dy * unit, z + dz * unit, w * unit, h * unit, l * unit, color);

    if (pine) {
      const needles = needleColors[seed % needleColors.length];
      put(0, 0, 0, 1, 10, 1, 0x7e6047);
      put(0, 4, 0, 8, 3, 7, needles);
      put(.5 * side, 7, 0, 6, 4, 5, needles);
      put(0, 11, 0, 4, 3, 3, 0x58784e);
      put(0, 14, 0, 2, 2, 1.5, 0x628458);
      if (near) put(2.5 * side, 6, -2.5, 3, 2, 3, 0x638454);
    } else {
      const leaves = birchColors[seed % birchColors.length];
      put(0, 0, 0, 1, 11, 1, 0xd7d1ae);
      put(side, 6, 0, 6, 4, 6, leaves);
      put(0, 9, -.5, 8, 4, 6, leaves);
      put(-side, 13, 0, 5, 3, 4, 0x87a653);
      if (near) {
        put(-2.5 * side, 8, -2.5, 3, 3, 3, 0x8dab59);
        put(.15 * side, 2 + seed % 2, -.47, .62, .32, .14, 0x686953);
        put(-.20 * side, 4.8, -.47, .50, .23, .14, 0x76715a);
      }
    }
  }

  function cottage(box, x, y, z, wall, roof) {
    const put = (dx, dy, dz, w, h, l, color) => box(x + dx, y + dy, z + dz, w, h, l, color);
    const trim = 0xe7d6a6, glass = 0x5f8990, beams = 0x826648;
    put(0, -.75, 0, 6.7, 1.3, 8.2, 0x888476);
    put(0, .55, 0, 6.5, 2.75, 8, wall);
    put(0, .56, 0, 6.61, .16, 8.09, beams);
    put(0, 3.17, 0, 6.65, .18, 8.07, beams);

    for (let tier = 0; tier < 4; tier++) {
      const width = 7.65 - tier * 1.75;
      const base = 3.34 + tier * .43;
      put(0, base, 0, width, .43, 8.85, roof);
      if (tier < 3) {
        for (const end of [-1, 1]) put(0, base, end * 4.43, width - 1.2, .38, .04, wall);
      }
    }
    put(1.35, 4.30, 1.45, .58, 1.45, .66, 0xa3765a);
    put(1.35, 5.75, 1.45, .78, .16, .86, 0x766862);

    // Two cream-coloured sashes beneath nailed-on lintels face the hillside.
    for (const end of [-1, 1]) {
      for (const offset of [-1.5, 1.5]) {
        put(offset, 1.32, end * 4.03, 1.23, 1.37, .14, trim);
        put(offset, 1.43, end * 4.11, .96, 1.11, .06, glass);
        put(offset, 1.43, end * 4.15, .09, 1.11, .04, trim);
        put(offset, 2.67, end * 4.07, 1.42, .12, .20, beams);
      }
    }
    for (const offset of [-2.6, 2.6]) {
      put(-3.26, 1.35, offset, .12, 1.28, 1.14, trim);
      put(-3.34, 1.46, offset, .06, 1.03, .89, glass);
    }
    put(-3.28, .61, 0, .15, 1.98, 1.03, beams);
    put(-3.37, 1.75, 0, .05, .6, .56, glass);
    put(-3.87, .07, 0, 1.42, .48, 1.9, 0xa5916c);
    put(-4.64, -.17, 0, .52, .43, 2.03, 0x9f8a69);
    put(-3.81, 2.67, 0, 1.43, .24, 2.16, roof);
    for (const edge of [-.85,.85]) put(-4.32, .55, edge, .11, 2.13, .11, beams);
  }

  function sky(box) {
    // Sparse summer cumulus. The stepped bases read from both the climb and the river outlook.
    const clouds = [
      [-300,134,430,1.1], [170,147,610,1.35], [415,163,332,.80],
      [-440,145,-410,1.35], [-520,152,115,.86], [210,163,-560,1.15]
    ];
    for (const [x,y,z,s] of clouds) {
      box(x,y,z,72*s,5*s,28*s,0xe0e9e4);
      box(x-8*s,y+4*s,z+2*s,48*s,7*s,26*s,0xedf1e8);
      box(x-14*s,y+10*s,z+2*s,23*s,5*s,18*s,0xf6f4e7);
      box(x+39*s,y+1*s,z+4*s,15*s,4*s,14*s,0xe4ebe4);
    }
  }
  function finish(box, goal, ground) {
    const {x,z}=goal, width=9, cell=width/12;
    const bannerBase=ground(x,z)+4.7;
    for (const side of [-1,1]) {
      const postX=x+side*(width/2+.13), foot=ground(postX,z)-.28;
      box(postX,foot,z,.26,bannerBase+cell*2-foot,.32,0xb85638);
      box(postX,foot+.24,z,.53,.55,.58,0x756957);
    }
    for (let row=0;row<2;row++) {
      for (let col=0;col<12;col++) {
        box(x-width/2+(col+.5)*cell,bannerBase+row*cell,z,cell,cell,.13,
            (row+col)%2 ? 0xf3e9cc : 0x28332e);
      }
    }
    return bannerBase+2*cell;
  }
  return {tree, cottage, sky, finish};
})();
