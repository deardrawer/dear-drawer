import { getPageBySlug, getEventById, getGuestsByEventId, getVenuesByPageId } from "@/lib/geunnalDb";
import { notFound } from "next/navigation";
import GuestEventClient from "./GuestEventClient";
import { getPageOgImage } from "@/lib/geunnalOg";
import { getShareThumbUrl } from "@/lib/geunnalShareThumb.server";
import { SHARE_THUMB_W, SHARE_THUMB_H, SHARE_TITLE, SHARE_DESCRIPTION } from "@/lib/geunnalShareThumb";
import type { Viewport, Metadata } from "next";
import { cardTheme } from "@/lib/geunnalShareTheme";

// 브라우저 · 앱 안 브라우저(카톡 등) 위쪽 막대 색 = 모임 테마 컬러 (정하지 않으면 사이트 기본 보라가 나옴)
export async function generateViewport({ params }: PageProps): Promise<Viewport> {
  const { eventId } = await params;
  const event = await getEventById(eventId).catch(() => null);
  return {
    width: 'device-width',
    initialScale: 1,
    maximumScale: 1,
    userScalable: false,
    themeColor: event ? cardTheme(event.card_color, event.side).value : '#111111',
  };
}

interface PageProps {
  params: Promise<{ slug: string; eventId: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, eventId } = await params;
  const page = await getPageBySlug(slug);
  if (!page) return {};
  const event = await getEventById(eventId);

  // 카카오톡 공유 카드와 같은 제목 · 설명 · 썸네일 (링크만 붙여 넣어도 같게 보임)
  const title = SHARE_TITLE(page.groom_name, page.bride_name);
  const description = SHARE_DESCRIPTION;
  const thumb = event && event.page_id === page.id ? await getShareThumbUrl(page, event).catch(() => null) : null;
  const image = thumb
    ? { url: thumb, width: SHARE_THUMB_W, height: SHARE_THUMB_H }
    : { url: await getPageOgImage(page), width: 800, height: 400 };

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: `https://invite.deardrawer.com/g/${slug}/share/${eventId}`,
      images: [image],
      type: 'website',
    },
  };
}

export default async function GuestSharePage({ params }: PageProps) {
  const { slug, eventId } = await params;

  const page = await getPageBySlug(slug);
  if (!page) notFound();

  const event = await getEventById(eventId);
  if (!event || event.page_id !== page.id) notFound();

  // Fetch guests and venue in parallel
  const [guests, venues] = await Promise.all([
    getGuestsByEventId(eventId),
    getVenuesByPageId(page.id),
  ]);

  const venue = venues.find(v => v.event_id === eventId) || null;

  return (
    <GuestEventClient
      eventId={event.id}
      eventName={event.name}
      eventDate={event.date}
      eventTime={event.time}
      eventLocation={event.location}
      eventSide={event.side}
      cardColor={event.card_color}
      greeting={event.greeting}
      eventArea={event.area || ''}
      eventRestaurant={event.restaurant || ''}
      guests={guests.map(g => g.name)}
      groomName={page.groom_name}
      brideName={page.bride_name}
      weddingDate={page.wedding_date}
      slug={slug}
      venueName={venue?.name}
      venueAddress={venue?.address}
      venueLat={venue?.lat}
      venueLng={venue?.lng}
    />
  );
}
