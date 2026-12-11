import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ScanLine, QrCode } from "lucide-react";
import MobileHeader from "../components/layout/MobileHeader";
import QRScanner from "../components/requests/QRScanner";
import { motion } from "framer-motion";
import { resolveQrIdentifier, resolveScannedQr } from "@/lib/qrPerson";

export default function Scan() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [scanning, setScanning] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState("");
  const openedIdentifier = useRef("");

  const goCreate = (person) =>
    navigate("/create", {
      state: { borrower_name: person.name || "", borrower_email: person.email },
    });

  // Cold open from a phone camera: /scan?u=<kleptokontact-or-id>.
  // (Signed-out visitors are sent to sign in first and returned here —
  // see ProtectedRoute + safeReturnTo.) Resolve the person and continue
  // straight into the lend flow with them preselected.
  useEffect(() => {
    const identifier = searchParams.get("u");
    if (!identifier || openedIdentifier.current === identifier) return;
    openedIdentifier.current = identifier;
    setResolving(true);
    resolveQrIdentifier(identifier)
      .then((person) => {
        if (person) {
          goCreate(person);
        } else {
          setResolveError("That code didn't match anyone on Cloud Klepto. Scan a code below or enter an email instead.");
          setResolving(false);
        }
      })
      .catch(() => {
        setResolveError("Couldn't look that code up. Scan a code below or enter an email instead.");
        setResolving(false);
      });
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  // In-app scan: accepts both the new URL format and legacy JSON codes.
  const handleScan = async (rawValue) => {
    setScanning(false);
    setResolving(true);
    try {
      const person = await resolveScannedQr(rawValue);
      if (person) {
        goCreate(person);
        return;
      }
      setResolveError("That isn't a Cloud Klepto code we could match. Try again or enter an email instead.");
    } catch (e) {
      setResolveError("Couldn't look that code up. Try again or enter an email instead.");
    }
    setResolving(false);
  };

  return (
    <div className="px-5 pb-4 min-h-screen bg-background">
      <MobileHeader title="Scan to Lend" />

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center gap-8"
      >
        {scanning ? (
          <div className="w-full max-w-xs">
            <QRScanner onScan={handleScan} />
            <Button
              variant="outline"
              className="w-full h-12 rounded-2xl font-semibold mt-4"
              onClick={() => setScanning(false)}
            >
              Cancel
            </Button>
          </div>
        ) : (
          <>
            <div className="relative w-64 h-64">
              <div className="absolute inset-0 rounded-3xl border-2 border-primary/30 bg-muted/30" />
              <div className="absolute top-3 left-3 w-8 h-8 border-t-[3px] border-l-[3px] border-primary rounded-tl-xl" />
              <div className="absolute top-3 right-3 w-8 h-8 border-t-[3px] border-r-[3px] border-primary rounded-tr-xl" />
              <div className="absolute bottom-3 left-3 w-8 h-8 border-b-[3px] border-l-[3px] border-primary rounded-bl-xl" />
              <div className="absolute bottom-3 right-3 w-8 h-8 border-b-[3px] border-r-[3px] border-primary rounded-br-xl" />
              <div className="absolute inset-0 flex items-center justify-center">
                <ScanLine className="w-10 h-10 text-primary/20" />
              </div>
            </div>

            <div className="text-center">
              <p className="font-semibold mb-1">Scan a user's QR code</p>
              <p className="text-sm text-muted-foreground">Point your camera at someone's Cloud Klepto QR to quickly start a loan</p>
              {resolving && <p className="text-sm text-muted-foreground mt-2">Opening their code…</p>}
              {resolveError && <p className="text-sm text-destructive mt-2">{resolveError}</p>}
            </div>
          </>
        )}

        <div className="w-full space-y-3">
          {!scanning && (
            <Button
              className="w-full h-14 rounded-2xl text-base font-semibold bg-primary hover:bg-primary/90 shadow-lg shadow-primary/25 gap-2"
              onClick={() => setScanning(true)}
            >
              <ScanLine className="w-4 h-4" />
              Start Scanning
            </Button>
          )}
          <Button
            variant="outline"
            className="w-full h-12 rounded-2xl font-semibold gap-2"
            onClick={() => navigate("/create")}
          >
            Enter Email Instead
          </Button>
        </div>
      </motion.div>
    </div>
  );
}