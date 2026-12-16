const drawings = {
  stats:'M3 3v18h18M7 16v-4m5 4V6m5 10V9',
  watch:'M6 4v16l13-8Z',
  pause:'M8 5v14M16 5v14',
  next:'M9 5l7 7-7 7',
  previous:'M15 5l-7 7 7 7',
  back:'M20 12H4m7-7-7 7 7 7',
  replay:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
  play: 'M4 20h16M6 17h12l-3-6 2-2 1-5h-3v3h-2V4h-2v3H9V4H6l1 5 2 2-3 6ZM9 11h6',
  learn: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1Zm0 0v14',
  library:'M4 4v16M8 4v16M12 7v13M15 5l5 14M3 17h6',
  style:'M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 2-2c0-1.5-2-1.6-2-3s1-2 2-2h3a3 3 0 0 0 3-3c0-4-4-8-9-8ZM7 11h.1M10 7h.1M15 7h.1M17 10h.1',
  add:'M12 5v14M5 12h14',
  hint:'M9 18h6M10 21h4M9 15c0-3-3-3-3-7a6 6 0 1 1 12 0c0 4-3 4-3 7Z',
  book:'M5 3h15v18H5zM8 3v18M3 7h3M3 12h3M3 17h3M12 8h5M12 12h4',
  compare:'M3 8h17l-4-4M21 16H4l4 4',
  target:'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12l8-8M16 4v4h4',
  question:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 17h.1',
  spark:'M11 4c1 6 2 7 8 8-6 1-7 2-8 8-1-6-2-7-8-8 6-1 7-2 8-8ZM19 2v5m-2.5-2.5h5',
  branch:'M6 19v-6c0-4 12-2 12-8M6 5v8M3 7l3-3 3 3M15 5h4v4M3 19a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
};
export default function Icon({name}:{name:keyof typeof drawings}) {
  return <svg aria-hidden="true" className="ui-icon" viewBox="0 0 24 24" width="20" height="20"
    fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d={drawings[name]}/>
  </svg>;
}
