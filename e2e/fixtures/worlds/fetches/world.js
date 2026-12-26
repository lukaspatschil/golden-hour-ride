export const name = 'Fetches';

export default async function build() {
  await fetch('https://example.com/tiles.json');
}
