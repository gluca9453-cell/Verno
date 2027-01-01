<div
  onClick={() => setResidenzaOpen(false)}
  style={{
    position: "fixed",
    inset: 0,
    backgroundColor: "rgba(44,40,35,0.34)",
    zIndex: 50,
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "center",
    padding: "60px 16px 20px",
  }}
>
  <div
    onClick={(e) => e.stopPropagation()}
    style={{
      width: "100%",
      maxWidth: 500,
      maxHeight: "calc(100dvh - 80px)",
      backgroundColor: "#faf8f4",
      border: "1px solid #e2dbd0",
      borderRadius: 20,
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
    }}
  >
    {/* Header fisso: non scorre mai e non si taglia */}
    <div
      style={{
        padding: "16px 18px 12px",
        borderBottom: "1px solid #ece6da",
        backgroundColor: "#faf8f4",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "start",
        flexShrink: 0,
      }}
    >
      <div>
        <div style={{ fontSize: 11, fontWeight: 600, color: "#7f5f24" }}>
          ANTEPRIMA INFORMATIVA
        </div>
        <h2 style={{ margin: "4px 0 0", fontSize: 20, fontWeight: 600 }}>
          Residenza Verno
        </h2>
      </div>
      <button
        onClick={() => setResidenzaOpen(false)}
        style={{
          border: "1px solid #dfd8ca",
          backgroundColor: "#fffdf9",
          borderRadius: 999,
          padding: "6px 12px",
          fontSize: 12,
          cursor: "pointer",
        }}
      >
        Chiudi
      </button>
    </div>

    {/* Corpo scrollabile */}
    <div
      style={{
        padding: "14px 18px 24px",
        overflowY: "auto",
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      {/* qui dentro restano identici: griglia Trial/Residenza, box Testo, Sovranità dati, Roadmap */}
    </div>
  </div>
</div>
