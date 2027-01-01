{residenzaOpen && (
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

            <div
              style={{
                padding: "14px 18px 24px",
                overflowY: "auto",
                display: "flex",
                flexDirection: "column",
                gap: 12,
              }}
            >
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div
                  style={{
                    backgroundColor: "#fffdf9",
                    border: "1px solid #e6e0d4",
                    borderRadius: 14,
                    padding: 14,
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 600 }}>Trial Atelier</div>
                  <div style={{ fontSize: 16, fontWeight: 600, marginTop: 4 }}>Attivo</div>
                  <p style={{ margin: "8px 0 0", fontSize: 12, color: "#665f56" }}>
                    3 modalità, Vault locale, export .md/.json e anteprima import.
                  </p>
                </div>
                <div
                  style={{
                    backgroundColor: "#fffdf9",
                    border: "1px solid #b0893e",
                    borderRadius: 14,
                    padding: 14,
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 600, color: "#7f5f24" }}>
                    Residenza
                  </div>
                  <div style={{ fontSize: 16, fontWeight: 600, marginTop: 4 }}>
                    In arrivo
                  </div>
                  <p style={{ margin: "8px 0 0", fontSize: 12, color: "#665f56" }}>
                    Continuità d&apos;uso e supporto dedicato senza lock-in.
                  </p>
                </div>
              </div>

              <div
                style={{
                  backgroundColor: "#fffdf9",
                  border: "1px solid #e6e0d4",
                  borderRadius: 14,
                  padding: 12,
                  display: "flex",
                  flexDirection: "column",
                  gap: 8,
                  fontSize: 12,
                  color: "#4a443d",
                  lineHeight: 1.5,
                }}
              >
                <div>
                  <strong>Trial Atelier (Attivo ora):</strong> 3 modalità, chat e Memory
                  Vault locale (export <code>.md</code>/<code>.json</code>, import con
                  anteprima, <em>Unisci</em>/<em>Sostituisci</em>) senza costi né checkout
                  attivo.
                </div>
                <div>
                  <strong>Cosa cambierà con Residenza (In arrivo):</strong> eventuali quote,
                  regole di rinnovo/recesso o continuità verranno dichiarate prima. Il
                  Trial non si converte in automatico in un addebito e il Vault resta
                  sempre esportabile.
                </div>
              </div>

              <div
                style={{
                  backgroundColor: "#f3efe6",
                  border: "1px solid #e2dbd0",
                  borderRadius: 14,
                  padding: 12,
                  fontSize: 12,
                }}
              >
                <strong>Sovranità dei dati:</strong> nessun checkout attivo. Hai{" "}
                {memories.length} voci salvate e sempre esportabili.
              </div>

              <div
                style={{
                  backgroundColor: "#faf8f4",
                  border: "1px dashed #dfd8ca",
                  borderRadius: 14,
                  padding: 12,
                  fontSize: 12,
                  color: "#665f56",
                  lineHeight: 1.5,
                }}
              >
                <strong style={{ color: "#2c2823" }}>
                  Strumenti &amp; formati (roadmap):
                </strong>{" "}
                non ancora attivi nel core. <em>PDF → JPG</em> è il prossimo modulo
                testabile nel browser; scansione documenti, <em>AutoCAD</em> (
                <code>.dwg</code>/<code>.dxf</code>) e <em>Photoshop</em> (
                <code>.psd</code>) richiedono strumenti o pipeline dedicate.
              </div>
            </div>
          </div>
        </div>
      )}
