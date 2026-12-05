import api from "./client";

// The logged-in trainer's own profile, or null if they haven't made one yet
export async function fetchMyTrainerProfile() {
  try {
    const res = await api.get("/trainers/me/profile");
    return res.data.profile;
  } catch (err) {
    if (err.response?.status === 404) return null;
    throw err;
  }
}

// Creates the profile the first time, updates it after that
export async function saveMyTrainerProfile(data) {
  const res = await api.put("/trainers/me/profile", data);
  return res.data.profile;
}

// All of the trainer's services, including hidden ones
export async function fetchMyServices() {
  const res = await api.get("/services/mine");
  return res.data.services;
}

export async function createService(data) {
  const res = await api.post("/services", data);
  return res.data.service;
}

export async function updateService(id, data) {
  const res = await api.put(`/services/${id}`, data);
  return res.data.service;
}

// Hides a service from clients (old bookings still keep it)
export async function hideService(id) {
  await api.delete(`/services/${id}`);
}

// Deletes a service for good (the server keeps a hidden copy if clients booked it before)
export async function deleteService(id) {
  await api.delete(`/services/${id}/permanent`);
}