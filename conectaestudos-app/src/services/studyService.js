import { supabase } from "../lib/supabase.js";

export async function createPlannerTask({ profileId, planId, title, subject, scheduledStart, materialId, status = "pending" }) {
  const { error } = await supabase.from("planner_tasks").insert({
    profile_id: profileId,
    plan_id: planId,
    title,
    subject,
    scheduled_start: scheduledStart,
    status,
    material_id: materialId || null
  });
  if (error) throw error;
}

export async function getPlannerTasks(profileId) {
  const { data, error } = await supabase.from("planner_tasks").select("*").eq("profile_id", profileId).order("scheduled_start", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function updatePlannerTask(taskId, updates) {
  const { error } = await supabase.from("planner_tasks").update(updates).eq("id", taskId);
  if (error) throw error;
}

export async function deletePlannerTask(taskId) {
  const { error } = await supabase.from("planner_tasks").delete().eq("id", taskId);
  if (error) throw error;
}

export async function createFlashcardDeck({ ownerId, title, subject, visibility = "private" }) {
  const { data, error } = await supabase.from("flashcard_decks").insert({ owner_id: ownerId, title, subject, visibility }).select().single();
  if (error) throw error;
  return data;
}

export async function getFlashcardDecks(ownerId) {
  const { data, error } = await supabase.from("flashcard_decks").select("*, flashcards(count)").eq("owner_id", ownerId).order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function getFlashcards(deckId) {
  const { data, error } = await supabase.from("flashcards").select("*").eq("deck_id", deckId).order("position", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function createFlashcard({ deckId, front, back }) {
  const { error } = await supabase.from("flashcards").insert({ deck_id: deckId, front, back });
  if (error) throw error;
}

export async function updateFlashcard(flashcardId, updates) {
  const { error } = await supabase.from("flashcards").update(updates).eq("id", flashcardId);
  if (error) throw error;
}

export async function deleteFlashcard(flashcardId) {
  const { error } = await supabase.from("flashcards").delete().eq("id", flashcardId);
  if (error) throw error;
}

export async function favoriteFlashcard({ profileId, flashcardId }) {
  const { error } = await supabase.from("flashcard_favorites").upsert({ profile_id: profileId, flashcard_id: flashcardId }, { onConflict: "profile_id,flashcard_id" });
  if (error) throw error;
}

export async function reviewFlashcard({ profileId, flashcardId, rating }) {
  const { error } = await supabase.from("flashcard_reviews").insert({
    profile_id: profileId,
    flashcard_id: flashcardId,
    rating,
    next_review_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
  });
  if (error) throw error;
}
