import { Injectable } from '@nestjs/common';

import { badRequest } from '@common/errors/api.errors';
import { PrismaService } from '@core/database';
import {
  mergeScannerSettings,
  readScannerSettings,
  type ScannerSettings,
  type ScannerSettingsPatch,
} from './scanner-settings';

const SETTINGS_ID = 1;

@Injectable()
export class ScannerSettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async current(): Promise<ScannerSettings> {
    const row = await this.prisma.scannerSettings.findUnique({
      where: { id: SETTINGS_ID },
    });
    return readScannerSettings(row?.values);
  }

  async update(patch: ScannerSettingsPatch): Promise<ScannerSettings> {
    const values = mergeScannerSettings(await this.current(), patch);
    if (!values) throw badRequest('invalid_scanner_settings');
    await this.prisma.scannerSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, values },
      update: { values },
    });
    return values;
  }
}
