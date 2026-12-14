// Brush silhouettes, in 100-unit squares. Each row is laid out right to left
// as on the entrance plaques. The cuts remain independent of system fonts.
const brush = {
  全: `M41 3 Q54 5 58 15 L52 21 Q64 31 98 45 Q101 50 80 53 Q71 51 48 26 Q29 48 2 55 Q30 31 41 12Z
      M28 44 Q49 41 61 36 Q74 36 68 44 L55 48 L53 58 Q69 52 70 61 Q71 65 53 67 L52 81 Q78 75 84 82 Q95 92 80 91 Q52 88 25 95 Q17 97 13 86 L42 82 L42 69 Q27 75 25 63 L42 60 L41 49 Q30 51 28 44Z`,
  臺: `M41 3 Q58 2 56 13 L73 9 Q84 9 81 16 L55 20 L54 24 Q75 19 72 27 L30 33 L25 28 L43 25 L43 21 L20 25 L13 18 L43 14Z
      M26 35 L66 30 L74 33 L69 44 L31 48Z M39 38 L40 42 L58 40 L60 36Z
      M12 46 L19 50 L84 43 Q94 42 99 51 L79 63 L81 51 L20 57 Q17 73 7 68 Q1 65 12 46Z
      M22 60 L69 54 L75 59 L43 64 L37 69 L58 66 L55 62 Q77 62 75 73 L68 74 L62 70 L55 72 L54 76 Q83 71 77 80 L54 83 L53 87 Q90 80 90 93 L51 94 L16 99 L8 91 L42 88 L42 84 L24 86 L18 80 L42 78 L42 73 L27 77 L21 73 L30 65Z`,
  首: `M24 11 Q46 12 42 25 Q35 32 24 11Z M57 2 Q70 1 71 10 L49 27 Q55 16 57 2Z
      M5 32 Q46 27 77 19 Q90 17 93 27 L54 32 L44 43 L68 39 L77 45 Q75 65 73 91 L66 98 L59 92 L36 95 L30 99 L24 92 L21 43 L32 46 L39 34 L13 41Z
      M35 52 L35 59 L54 55 L57 61 L35 67 L35 73 L54 69 L57 75 L36 81 L36 86 L60 83 L62 47Z`,
  學: `M31 4 L36 12 L23 19 L24 23 L32 20 L33 26 L24 29 L26 37 L62 33 L69 16 L61 17 L60 10 L76 5 L85 11 L75 32 L86 31 Q95 30 99 41 L78 54 L81 40 L19 47 Q14 62 5 58 Q2 55 11 36 L16 39 L12 15Z
      M36 9 L43 6 L48 10 L55 1 L60 7 L53 14 L59 20 L54 24 L48 19 L41 23 L47 27 L56 22 L60 28 L49 35 L43 30 L35 34 L40 26 L36 22 L43 15Z
      M25 51 L65 44 L74 51 L55 63 Q88 55 93 65 L90 69 L57 70 Q63 94 48 100 L30 86 L45 87 L45 72 L14 78 L6 69 L43 64 L40 59 L49 59 L54 54 L31 58Z`,
  泮: `M10 13 Q31 14 30 29 Q23 34 10 13Z M3 38 Q19 37 20 50 Q14 56 3 38Z M7 80 Q14 78 32 49 L20 92 Q14 99 7 80Z
      M34 21 Q55 25 47 39 Q39 40 34 21Z M79 11 Q93 16 89 23 L68 37Z
      M51 4 Q69 2 67 14 L64 40 Q88 32 86 44 L64 49 L64 58 Q93 50 98 63 L64 67 Q64 96 56 99 L52 69 L32 73 L25 65 L52 60 L52 51 L38 55 L31 46 L52 42Z`,
  宮: `M38 4 Q58 2 59 16 L80 12 Q92 11 98 23 L77 37 L78 23 L22 30 Q15 49 7 43 Q2 38 13 17 L19 21 L47 17Z
      M24 36 L66 29 L75 35 L67 55 L53 56 L44 67 L72 61 L82 70 L74 94 L66 98 L61 92 L34 96 L27 99 L19 66 L32 69 L38 58 L30 59Z
      M37 41 L39 50 L57 47 L60 38Z M34 77 L36 87 L63 83 L65 72Z`,
}

export function drawInscription(c:CanvasRenderingContext2D, temple:boolean,x:number,y:number){
  const glyphs=temple?[brush.全,brush.臺,brush.首,brush.學]:[brush.泮,brush.宮]
  const size=temple?15.8:15
  c.save()
  c.translate(x,y)
  glyphs.forEach((outline,i)=>{
    const path=new Path2D(outline)
    c.save()
    c.translate(((glyphs.length-1)/2-i)*(size+1.5),0)
    c.rotate([-.05,-.018,-.068,.012][i])
    c.scale(size/100,size/100)
    c.translate(-50,-50)
    // A raised gold edge on the black tablet, a recessed stroke in the stone.
    c.fillStyle=temple?'#8c4e22':'#ffe3b8'
    c.translate(2,5)
    c.fill(path,'evenodd')
    c.translate(-2,-5)
    c.fillStyle=temple?'#f2c47c':'#735238'
    c.fill(path,'evenodd')
    c.restore()
  })
  c.restore()
}
