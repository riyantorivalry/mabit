import { id, type Scene } from '../fixtures/scene';

export function arrangeManagedEvents(scene: Scene) {
  scene.game.isAdmin = true;
  const current = {
    id: scene.event.id,
    slug: scene.event.slug,
    title: scene.event.title,
    description: 'Cerita acara sintetis',
    location: 'Depok',
    startsAt: '2099-01-01T11:00:00.000Z',
    endsAt: '2099-01-01T23:00:00.000Z',
    status: 'live',
    registrationOpen: true,
    capacity: 100,
    version: 7,
    canEdit: true,
  };
  Object.assign(scene.event, {
    description: current.description,
    location: current.location,
    starts_at: current.startsAt,
    ends_at: current.endsAt,
  });
  const events = [
    current,
    { ...current, id: id(80), slug: 'other-ui', title: 'Acara Lain UI' },
  ];
  scene.handlers.get_managed_events = () => ({ canCreate: true, events });
  scene.handlers.manage_event = (body) => {
    const event = events.find((row) => row.id === body.p_id)!;
    if (body.p_version !== event.version) throw new Error('VERSION_CONFLICT');
    Object.assign(event, body.p_payload);
    event.version++;
    if (event.id === scene.event.id)
      Object.assign(scene.event, {
        title: event.title,
        description: event.description,
        location: event.location,
        starts_at: event.startsAt,
        ends_at: event.endsAt,
        capacity: event.capacity,
        registration_open: event.registrationOpen,
      });
    return { id: event.id, slug: event.slug };
  };
  scene.handlers.delete_event = (body) => {
    const index = events.findIndex((row) => row.id === body.p_event);
    if (index < 0 || events[index].slug !== body.p_confirm_slug)
      throw new Error('CONFIRMATION_MISMATCH');
    events.splice(index, 1);
  };
  return { current, events };
}
