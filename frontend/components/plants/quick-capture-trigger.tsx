"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { QuickCaptureDrawer } from "./quick-capture-drawer";
import type { PlantDetailRead } from "@/lib/types";

export function QuickCaptureTrigger({ plant }: { plant: PlantDetailRead }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Icon name="photo_camera" />
        צלם עכשיו
      </Button>
      <QuickCaptureDrawer plant={plant} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
