import { supabase } from "../lib/supabase.js";

export async function getNotifications(profileId) {
  const { data, error } = await supabase.from("notifications").select("*").eq("profile_id", profileId).order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function markAllNotificationsRead(profileId) {
  const { error } = await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("profile_id", profileId)
    .is("read_at", null);
  if (error) throw error;
}

export function subscribeToNotifications(profileId, callback) {
  return supabase
    .channel(`notifications-${profileId}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `profile_id=eq.${profileId}` }, callback)
    .subscribe();
}
