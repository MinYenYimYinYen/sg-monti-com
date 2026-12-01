"use client";

import { useSelector } from "react-redux";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";
import { StoredImageGallery } from "@/app/storedImage/_components/StoredImageGallery";
import { PastedImageQueue } from "@/app/storedImage/pastedImage/_components/PastedImageQueue";
import { PasteInstructions } from "@/app/storedImage/pastedImage/_components/PasteInstructions";
import { usePasteCapture } from "@/app/storedImage/pastedImage/usePasteCapture";
import { useStoredImages } from "@/app/storedImage/useStoredImages";

/**
 * A test surface for the stored image module: paste or choose pictures, save them, and see them
 * come back through the GET route. Mounted inside the `storedImage.read` gate, so its load only
 * fires once the gate is open.
 */
export function StoredImageWorkspace() {
  const allows = useSelector(userCapabilitiesSelect.allows);
  const canWrite = allows(can.storedImage.write);
  useStoredImages();
  usePasteCapture({ enabled: canWrite });

  return (
    <div className="h-full overflow-y-auto">
      <div className="flex flex-col gap-6 p-6">
        <h1 className="text-2xl font-bold">Stored images</h1>
        <PasteInstructions canWrite={canWrite} />
        <PastedImageQueue canWrite={canWrite} />
        <StoredImageGallery />
      </div>
    </div>
  );
}
