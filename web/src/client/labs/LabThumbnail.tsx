// The list never executes user-authored simulation code.
export function LabThumbnail({ binary }: { binary: boolean }) {
  return (
    <svg className="lab-thumbnail" viewBox="0 0 84 54" aria-hidden="true">
      <path d="M0 27h84M42 0v54" stroke="#69869f" strokeDasharray="2 4" />
      {binary ? (
        [1, 0, 1].map((bit, i) => (
          <g key={i} transform={"translate(" + (11 + i * 22) + " 12)"}>
            <rect width="18" height="30" rx="6" fill={bit ? "#ffae6f" : "#54718a"} />
            <text
              x="9"
              y="20"
              textAnchor="middle"
              fill={bit ? "#172d43" : "white"}
              fontSize="14"
              fontWeight="700"
            >
              {bit}
            </text>
          </g>
        ))
      ) : (
        <>
          <path d="M4 28 Q14 1 24 28T44 28T64 28T84 28" stroke="#81dadd" strokeWidth="2" fill="none" />
          <path d="M4 37L24 15 44 38 64 16 81 30" stroke="#ffb57d" strokeWidth="2" fill="none" />
          <circle cx="64" cy="16" r="4" fill="#ffb57d" />
        </>
      )}
    </svg>
  );
}
