/* palette.js — colours by ROLE.
   Every piece of every part draws its own set from here: a body, a dark, a metal,
   a light and two accents. Ranges were read off the Lakel reference set: navy and
   aubergine darks, cream and ochre bodies, coral / teal / violet accents.
   dark 3 · host 2 · body 6 · light 2 · metal 2 · accent 5  = 20 */
const P = (name, void_, glow, dark, host, body, light, metal, accent) => ({ name, void: void_, glow, cols: [...dark, ...host, ...body, ...light, ...metal, ...accent] });
export const PALETTES = {
  lapis: P('Lapis & gold', '#0d1a3c', '#f3c766', ['#131c42', '#2a1c3f', '#0f3040'], ['#e8dcbc', '#cfe0dd'], ['#2456a8', '#c9862b', '#1f8f98', '#d8c9a0', '#b8452f', '#5a4a9c'], ['#f6ecd2', '#dcecec'], ['#cf9c42', '#a8703c'], ['#ee6a3c', '#2fb6bd', '#f4c84a', '#d2446c', '#7a66d0']),
  carnival: P('Carnival', '#3a1147', '#ffd76a', ['#3b1246', '#1b2360', '#5a1538'], ['#f6dfae', '#f3c9bd'], ['#c72f6b', '#e8912a', '#2c57b8', '#1fa3a8', '#8a3aa6', '#e2543a'], ['#fff0cf', '#ffd9d0'], ['#dba545', '#c07a40'], ['#ff7a3a', '#27c0c4', '#ffd84a', '#ff4f86', '#5b7df0']),
  verdigris: P('Verdigris', '#0a2b33', '#ffd98a', ['#0c2d35', '#2b2140', '#123f3a'], ['#e6e2c8', '#bfe0d2'], ['#1f8478', '#c7892f', '#2e6fa0', '#d9cfa6', '#c05a34', '#5f9a4a'], ['#f4f0da', '#d6f0e6'], ['#c89c4c', '#9f7040'], ['#ef7a45', '#4cc9b0', '#f2cc55', '#d64f63', '#8a78d6']),
  coral: P('Coral reef', '#1b2050', '#ffc98a', ['#2a1a4a', '#17305c', '#4c1a3a'], ['#f4e0c8', '#f0cdb4'], ['#e0603f', '#2a8fb0', '#e8a33c', '#a03c78', '#2fa38c', '#f0c89a'], ['#fff1dc', '#d8f0f2'], ['#d8a64e', '#b8744a'], ['#ff6f52', '#38c4cc', '#ffd35c', '#f0508c', '#7c70e0']),
  bronze: P('Bronze age', '#1c1712', '#e8b860', ['#241a14', '#16242c', '#3a1c18'], ['#d9c8a2', '#b9b49a'], ['#8f6428', '#3c6468', '#a4512a', '#c4a868', '#5a4a34', '#6e7a48'], ['#f0e4c4', '#d6dccc'], ['#c2934a', '#96643a'], ['#d8622c', '#4c9ca0', '#eabc50', '#a83c38', '#7a86b0']),
  winter: P('Porcelain', '#152a52', '#dcecff', ['#17295a', '#20204a', '#123c58'], ['#eef2f0', '#d4e2ee'], ['#2c5fae', '#dfe6e6', '#4f8fc0', '#c79a4a', '#33479a', '#7fa9c4'], ['#ffffff', '#e2eefa'], ['#cfae68', '#a88a5e'], ['#e0704a', '#4cb4d8', '#f0cf6a', '#c25a86', '#6f7ad8']),
  garden: P('Night garden', '#101f36', '#f6de84', ['#13233c', '#1c3a2c', '#38183c'], ['#ece4bc', '#cfe2b4'], ['#3f8a4c', '#d9812e', '#255f9a', '#c8b254', '#b83a4c', '#6a4fa4'], ['#f8f2d0', '#e0f0d0'], ['#d0a348', '#a4713c'], ['#f0643c', '#3cbcae', '#f8d450', '#e0508c', '#8c7ae4']),
  paper: P('Old print', '#ead9b4', '#fff6dc', ['#22304e', '#4a2430', '#1f4648'], ['#f2e4c0', '#dfd2b0'], ['#2f5f94', '#c78730', '#b04a34', '#2f8a84', '#8c4a78', '#8f9a4c'], ['#fbf2d8', '#e8eede'], ['#d49c36', '#b87434'], ['#e0643a', '#38a4a8', '#ecbc48', '#c44468', '#6a68b8'])
};
export const rgb = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
