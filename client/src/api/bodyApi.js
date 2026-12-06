import api from "./client";

// Body and movement info (injuries, mobility and so on). null if the client hasn't added any.
export async function fetchBody() {
  const res = await api.get("/users/me/body");
  return res.data.bodyProfile;
}

export async function saveBody(data) {
  const res = await api.put("/users/me/body", data);
  return res.data.bodyProfile;
}

export async function deleteBody() {
  await api.delete("/users/me/body");
}