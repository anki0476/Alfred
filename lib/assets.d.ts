// Vite turns `?url` imports into the URL of the emitted file.
declare module "*?url" {
  const src: string;
  export default src;
}
