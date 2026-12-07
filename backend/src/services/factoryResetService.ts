import {
  getOrCreateSetupToken,
  resetRuntimeConfigFiles,
} from '../config/runtimeConfig.js';
import { resetContentConfig } from '../config/contentConfig.js';
import { prisma } from '../lib/prisma.js';
import { deleteSiteLogo } from './siteLogoService.js';

export async function factoryReset() {
  await prisma.$transaction([
    prisma.rconSchedule.deleteMany(),
    prisma.rconShortcut.deleteMany(),
    prisma.rconShortcut.createMany({
      data: [
        { id: 'online-players', label: '在线玩家', command: 'list' },
        { id: 'neoforge-tps', label: 'NeoForge TPS', command: 'neoforge tps' },
      ],
    }),
    prisma.rconAttempt.deleteMany(),
    prisma.adminLog.deleteMany(),
    prisma.adminSession.deleteMany(),
    prisma.application.deleteMany(),
    prisma.admin.deleteMany(),
  ]);

  resetRuntimeConfigFiles();
  resetContentConfig();
  deleteSiteLogo();

  return {
    setupToken: getOrCreateSetupToken().token,
  };
}
