<header
  style={{
    display: "flex",
    flexDirection: "column",
    gap: 10,
    padding: "12px 16px",
    borderBottom: "1px solid #ece6da",
    backgroundColor: "#faf8f4",
  }}
>
  {/* Riga 1: Logo + Titolo + Sottotitolo */}
  <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
    <VernoMark size={36} />
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 16, fontWeight: 600, color: "#18181b", lineHeight: 1.2 }}>
        Verno
      </div>
      <div
        style={{
          fontSize: 12,
          color: "#665f56",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {mode} · {memories.length} memorie
      </div>
    </div>
  </div>

  {/* Riga 2: Pulsanti allineati senza sovrapposizioni */}
  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
    <button
      type="button"
      onClick={handleNewChat}
      style={{
        border: "1px solid #dfd8ca",
        backgroundColor: "#fffdf9",
        borderRadius: 999,
        padding: "6px 12px",
        fontSize: 12,
        whiteSpace: "nowrap",
        cursor: "pointer",
      }}
    >
      Nuova chat
    </button>
    <button
      type="button"
      onClick={() => setResidenzaOpen(true)}
      style={{
        border: "1px solid #dfd8ca",
        backgroundColor: "#fffdf9",
        borderRadius: 999,
        padding: "6px 12px",
        fontSize: 12,
        whiteSpace: "nowrap",
        cursor: "pointer",
      }}
    >
      Residenza
    </button>
    <button
      type="button"
      onClick={() => setVaultOpen(true)}
      style={{
        border: "1px solid #dfd8ca",
        backgroundColor: "#fffdf9",
        borderRadius: 999,
        padding: "6px 12px",
        fontSize: 12,
        whiteSpace: "nowrap",
        cursor: "pointer",
      }}
    >
      ● Vault ({memories.length})
    </button>
  </div>
</header>
