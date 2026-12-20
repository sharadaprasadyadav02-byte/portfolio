import { useEffect, useState } from "react";

export const RESUME_URL = "/resume.pdf";
// Name the visitor sees in their Downloads folder.
export const RESUME_FILE_NAME = "Sharada_Prasad_Yadav_Java_Backend_Developer_Resume.pdf";

// Shows the "Download Resume" button only when public/resume.pdf really exists.
// Dev server and Nginx return index.html for missing files, so we check the content type.
export default function useResume() {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    let mounted = true;
    fetch(RESUME_URL, { method: "HEAD" })
      .then((response) => {
        const type = response.headers.get("content-type") || "";
        if (mounted) setAvailable(response.ok && type.includes("pdf"));
      })
      .catch(() => {
        if (mounted) setAvailable(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return available;
}
