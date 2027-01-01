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
    padding: "64px 16px 24px",
    overflowY: "auto",
  }}
>
  <div
    onClick={(e) => e.stopPropagation()}
    style={{
      width: "100%",
      maxWidth: 500,
      maxHeight: "calc(100dvh - 88px)",
      overflowY: "auto",
      backgroundColor: "#faf8f4",
      border: "1px solid #e2dbd0",
      borderRadius: 20,
      padding: "0 18px 24px",
      display: "flex",
      flexDirection: "column",
      gap: 12,
    }}
  >
    <div
      style={{
        position: "sticky",
        top: 0,
        zIndex: 10,
        backgroundColor: "#faf8f4",
        paddingTop: 18,
        paddingBottom: 10,
        borderBottom: "1px solid #ece6da",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "start",
      }}
    >
