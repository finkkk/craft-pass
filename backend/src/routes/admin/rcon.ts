import { Router } from 'express';
import { z } from 'zod';
import { RconScheduleStatus } from '../../generated/prisma/enums.js';
import { prisma } from '../../lib/prisma.js';
import {
  executeRconCommand,
  getRconConnectionStatus,
  RconCommandBlockedError,
  RconCustomCommandsDisabledError,
  RconNotConfiguredError,
  validateRconCommand,
} from '../../services/rconService.js';
import { HttpError } from '../../utils/HttpError.js';

const commandSchema = z.string().trim().min(1).max(300)
  .refine((command) => !/[\r\n]/.test(command), '命令不能包含换行');
const commandInput = z.strictObject({ command: commandSchema });
const shortcutInput = commandInput.extend({ label: z.string().trim().min(1).max(40) });
const scheduleInput = commandInput.extend({
  runAt: z.iso.datetime().transform((value) => new Date(value)),
  daily: z.boolean(),
});

export const adminRconRouter = Router();

adminRconRouter.get('/status', async (_request, response) => {
  response.json(await getRconConnectionStatus());
});

adminRconRouter.post('/command', async (request, response) => {
  const { command } = parseInput(commandInput, request.body, 'RCON 命令格式不正确');
  try {
    response.json(await executeRconCommand(command));
  } catch (error) {
    throw mapRconCommandError(error);
  }
});

adminRconRouter.get('/shortcuts', async (_request, response) => {
  response.json(await prisma.rconShortcut.findMany({
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  }));
});

adminRconRouter.post('/shortcuts', async (request, response) => {
  const data = parseInput(shortcutInput, request.body, '常用命令需要名称和命令内容');
  response.status(201).json(await prisma.rconShortcut.create({ data }));
});

adminRconRouter.put('/shortcuts/:id', async (request, response) => {
  const data = parseInput(shortcutInput, request.body, '常用命令需要名称和命令内容');
  const { count } = await prisma.rconShortcut.updateMany({
    where: { id: request.params.id },
    data,
  });
  if (count === 0) {
    throw new HttpError(404, 'RCON_SHORTCUT_NOT_FOUND', '常用命令不存在');
  }
  response.status(204).end();
});

adminRconRouter.delete('/shortcuts/:id', async (request, response) => {
  await prisma.rconShortcut.deleteMany({ where: { id: request.params.id } });
  response.status(204).end();
});

adminRconRouter.get('/schedules', async (_request, response) => {
  response.json(await prisma.rconSchedule.findMany({
    orderBy: [
      { nextRunAt: { sort: 'asc', nulls: 'last' } },
      { lastRunAt: 'desc' },
      { id: 'asc' },
    ],
  }));
});

adminRconRouter.post('/schedules', async (request, response) => {
  const { command, runAt, daily } = parseInput(
    scheduleInput,
    request.body,
    '定时任务需要命令、执行时间和重复方式',
  );
  if (!(runAt.getTime() > Date.now())) {
    throw new HttpError(400, 'RCON_SCHEDULE_IN_PAST', '请选择未来的执行时间');
  }
  try {
    validateRconCommand(command);
  } catch (error) {
    throw mapRconCommandError(error);
  }
  response.status(201).json(await prisma.rconSchedule.create({
    data: { command, daily, nextRunAt: runAt },
  }));
});

adminRconRouter.delete('/schedules/:id', async (request, response) => {
  const { count } = await prisma.rconSchedule.deleteMany({
    where: {
      id: request.params.id,
      OR: [
        { lastStatus: null },
        { lastStatus: { not: RconScheduleStatus.RUNNING } },
      ],
    },
  });
  if (count === 0 && await prisma.rconSchedule.findUnique({
    where: { id: request.params.id },
    select: { id: true },
  })) {
    throw new HttpError(409, 'RCON_SCHEDULE_RUNNING', '命令已开始执行，请等待结果');
  }
  response.status(204).end();
});

function parseInput<T extends z.ZodType>(schema: T, input: unknown, message: string): z.output<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new HttpError(400, 'VALIDATION_ERROR', message, z.flattenError(result.error));
  }
  return result.data;
}

function mapRconCommandError(error: unknown) {
  if (error instanceof RconCommandBlockedError) {
    return new HttpError(403, 'RCON_COMMAND_BLOCKED', error.message, {
      blockedCommand: error.blockedCommand,
    });
  }
  if (error instanceof RconCustomCommandsDisabledError) {
    return new HttpError(403, 'RCON_CUSTOM_COMMANDS_DISABLED', error.message);
  }
  if (error instanceof RconNotConfiguredError) {
    return new HttpError(409, 'RCON_NOT_CONFIGURED', error.message);
  }
  return new HttpError(
    503,
    'RCON_COMMAND_FAILED',
    error instanceof Error ? error.message : 'RCON 命令执行失败',
  );
}
