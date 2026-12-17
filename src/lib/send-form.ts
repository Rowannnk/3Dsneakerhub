"use client";

const DROPPED = "The connection dropped before everything was sent. Your photos and details are still here, so try again.";

/** Posts a form and reports how much has been sent, which fetch can't do. Fails with a message people can read. */
export function sendForm<T>(url: string, body: FormData, messages: { failed: string; lost: string }, onProgress?: (sent: number) => void) {
  return new Promise<T>((resolve, reject) => {
    const request = new XMLHttpRequest();
    let allSent = false;
    request.upload.onprogress = (event) => event.lengthComputable && onProgress?.(event.loaded / event.total);
    request.upload.onload = () => { allSent = true; };
    request.onerror = () => reject(new Error(allSent ? messages.lost : DROPPED));
    request.onload = () => {
      let answer: (T & { error?: string }) | null = null;
      try {
        answer = JSON.parse(request.responseText);
      } catch {
        // A crash or a proxy can answer with a web page.
      }
      if (request.status < 400 && answer) resolve(answer);
      else reject(new Error(answer?.error ?? messages.failed));
    };
    request.open("POST", url);
    request.send(body);
  });
}
