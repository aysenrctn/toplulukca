import {
  ALL_COMMUNITY_PERMISSIONS,
  CommunityPermission,
  sortPermissions,
} from './community-permission.js';

describe('CommunityPermission', () => {
  it('beş izin vardır ve değerleri plandaki adlarla aynıdır', () => {
    expect(ALL_COMMUNITY_PERMISSIONS).toEqual([
      'MEMBERS',
      'EVENTS',
      'ANNOUNCEMENTS',
      'COMMUNITY',
      'ADMINS',
    ]);
  });

  describe('sortPermissions', () => {
    it('izinleri veriliş sırasından bağımsız, sabit sıraya dizer', () => {
      expect(
        sortPermissions([
          CommunityPermission.Admins,
          CommunityPermission.Events,
          CommunityPermission.Members,
        ]),
      ).toEqual(['MEMBERS', 'EVENTS', 'ADMINS']);
    });

    it('yinelenen izni bir kez döner', () => {
      expect(
        sortPermissions([
          CommunityPermission.Events,
          CommunityPermission.Events,
        ]),
      ).toEqual(['EVENTS']);
    });

    it('boş liste için boş liste döner', () => {
      expect(sortPermissions([])).toEqual([]);
    });
  });
});
