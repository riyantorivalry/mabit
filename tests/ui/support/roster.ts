import { id, type Scene } from '../fixtures/scene';
import type { Dashboard } from '../../../src/features/staff/api';

export function arrangeRoster(scene: Scene, count = 1) {
  const roster: Dashboard = {
    rosterVersion: 4,
    teams: [
      {
        id: id(30),
        companionName: 'Salman Al-Farisi',
        label: '',
        capacity: 8,
        count: 0,
      },
      {
        id: id(31),
        companionName: 'Bilal bin Rabah',
        label: '',
        capacity: 1,
        count: 1,
      },
    ],
    participants: Array.from({ length: count }, (_, index) => ({
      id: id(100 + index),
      fullName: 'Peserta Misi UI ' + (index + 1),
      nickname: 'Pengirim UI ' + (index + 1),
      phone: '+6281234567890',
      origin: 'Depok',
      status: 'checked_in',
      checkedInAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      isStudying: false,
      studyMajor: null,
      institution: null,
      isWorking: false,
      occupation: null,
      teamId: null,
    })),
  };
  scene.game.isAdmin = true;
  scene.handlers.get_staff_dashboard_page = (body) => {
    const filtered = roster.participants.filter(
      (participant) =>
        (body.p_status === 'all' || participant.status === body.p_status) &&
        (body.p_team === 'all' ||
          (body.p_team === 'none'
            ? !participant.teamId
            : participant.teamId === body.p_team)) &&
        (body.p_branch == null ||
          (participant.branchName?.trim() ?? '').toLowerCase() ===
            String(body.p_branch).toLowerCase()) &&
        [
          participant.fullName,
          participant.nickname,
          participant.phone,
          participant.origin,
          participant.branchName ?? '',
        ].some((text) =>
          text
            .toLowerCase()
            .includes(String(body.p_search ?? '').toLowerCase()),
        ),
    );
    return {
      ...roster,
      participants: body.p_members
        ? filtered
        : filtered.slice(body.p_page * 20, (body.p_page + 1) * 20),
      filteredTotal: filtered.length,
      branchOptions: Array.from(
        new Set(
          roster.participants.flatMap(({ branchName }) =>
            branchName ? [branchName] : [],
          ),
        ),
      ).sort(),
      stats: {
        total: roster.participants.length,
        checked: roster.participants.filter((p) => p.status === 'checked_in')
          .length,
        unassigned: roster.participants.filter(
          (p) => p.status !== 'inactive' && !p.teamId,
        ).length,
      },
    };
  };
  scene.handlers.manage_teams = (body) => {
    if (body.p_version !== roster.rosterVersion)
      throw new Error('VERSION_CONFLICT');
    if (body.p_action === 'assign') {
      const participant = roster.participants.find(
        (p) => p.id === body.p_payload.participantId,
      )!;
      const old = roster.teams.find((t) => t.id === participant.teamId);
      const target = roster.teams.find((t) => t.id === body.p_payload.teamId);
      if (target && target.id !== old?.id && target.count >= target.capacity)
        throw new Error('TEAM_FULL');
      if (old) old.count--;
      if (target) target.count++;
      participant.teamId = body.p_payload.teamId;
    }
    if (body.p_action === 'auto') {
      for (const participant of roster.participants.filter(
        (p) => p.status !== 'inactive' && !p.teamId,
      )) {
        const target = roster.teams.find((t) => t.count < t.capacity);
        if (!target) throw new Error('INSUFFICIENT_CAPACITY');
        participant.teamId = target.id;
        target.count++;
      }
    }
    if (body.p_action === 'create') {
      if (
        roster.teams.some(
          (t) =>
            t.companionName === body.p_payload.companionName &&
            t.label === body.p_payload.label,
        )
      )
        throw new Error('DUPLICATE_TEAM');
      roster.teams.push({
        id: id(32),
        companionName: body.p_payload.companionName,
        label: body.p_payload.label,
        capacity: body.p_payload.capacity,
        count: 0,
      });
    }
    roster.rosterVersion++;
  };
  scene.handlers.deactivate_participant = (body) => {
    const participant = roster.participants.find(
      (p) => p.id === body.p_participant,
    )!;
    participant.status = 'inactive';
    const team = roster.teams.find((t) => t.id === participant.teamId);
    if (team) team.count--;
    participant.teamId = null;
    roster.rosterVersion++;
  };
  scene.handlers.reactivate_participant = (body) => {
    const participant = roster.participants.find(
      (p) => p.id === body.p_participant,
    )!;
    participant.status = participant.checkedInAt ? 'checked_in' : 'registered';
    roster.rosterVersion++;
  };
  return roster;
}
