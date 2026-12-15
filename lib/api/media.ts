import { adminApi, toApiError, type ApiSchemas } from "./client";

export async function requestUploadSignature(
  payload: ApiSchemas["UploadSignatureRequest"]
): Promise<ApiSchemas["UploadSignatureResponse"]> {
  const { data, error, response } = await adminApi.POST(
    "/api/v1/admin/media/upload-signature",
    { body: payload }
  );

  if (!response.ok || !data) {
    throw toApiError(error, response, "Unable to authorize image upload.");
  }

  return data;
}

export async function uploadAdminMedia(
  file: File,
  folder: ApiSchemas["MediaFolder"] = "products"
): Promise<string> {
  const sig = await requestUploadSignature({
    folder,
    content_type: file.type,
    file_size: file.size,
  });

  const formData = new FormData();
  for (const [key, val] of Object.entries(sig.fields)) {
    formData.append(key, val);
  }
  formData.append("file", file);

  const uploadRes = await fetch(sig.upload_url, {
    method: sig.method || "POST",
    body: formData,
  });

  if (!uploadRes.ok) {
    throw new Error("Image upload to storage provider failed. Please try again.");
  }

  try {
    const json = (await uploadRes.json()) as { secure_url?: string; url?: string };
    return json.secure_url || json.url || sig.public_url;
  } catch {
    return sig.public_url;
  }
}
