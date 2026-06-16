import { supabase } from "../lib/supabase.js";
import { createNotification } from "./feedService.js";

export async function getProfileOverview(profileId) {
  const { data, error } = await supabase.from("student_profile_overview").select("*").eq("id", profileId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateProfile(profileId, updates) {
  const { data, error } = await supabase.from("profiles").update(updates).eq("id", profileId).select().single();
  if (error) throw error;
  return data;
}

export async function followStudent({ followerId, followedId }) {
  const { data: existing } = await supabase.from("followers").select("follower_id").eq("follower_id", followerId).eq("followed_id", followedId).maybeSingle();
  if (existing) return false;
  const { error } = await supabase.from("followers").insert({ follower_id: followerId, followed_id: followedId });
  if (error) throw error;
  await createNotification({ profileId: followedId, actorId: followerId, type: "follow", title: "Novo seguidor", body: "Um estudante começou a seguir você.", linkUrl: `/perfil/${followerId}` });
  return true;
}

export async function unfollowStudent({ followerId, followedId }) {
  const { error } = await supabase.from("followers").delete().eq("follower_id", followerId).eq("followed_id", followedId);
  if (error) throw error;
}

export async function isFollowing({ followerId, followedId }) {
  const { data, error } = await supabase.from("followers").select("follower_id").eq("follower_id", followerId).eq("followed_id", followedId).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

export async function getFollowers(profileId) {
  const { data, error } = await supabase
    .from("followers")
    .select("created_at, profiles:follower_id(id, full_name, username, avatar_url, grade, school_name)")
    .eq("followed_id", profileId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data || []).map((item) => item.profiles).filter(Boolean);
}

export async function getFollowing(profileId) {
  const { data, error } = await supabase
    .from("followers")
    .select("created_at, profiles:followed_id(id, full_name, username, avatar_url, grade, school_name)")
    .eq("follower_id", profileId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data || []).map((item) => item.profiles).filter(Boolean);
}
