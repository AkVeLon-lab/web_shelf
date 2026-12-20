import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { LoanLifecycleService } from './loan-lifecycle.service';

@Injectable()
export class LoanLifecycleTask implements OnApplicationBootstrap {
  private readonly logger = new Logger(LoanLifecycleTask.name);
  private running = false;

  constructor(private readonly lifecycle: LoanLifecycleService) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.refreshOpenItems();
  }

  @Cron(CronExpression.EVERY_30_SECONDS, {
    name: 'loan-lifecycle',
    timeZone: 'Asia/Irkutsk',
    waitForCompletion: true,
  })
  async refreshOpenItems(): Promise<void> {
    // Защищает и первый проход при запуске, который вызывается вне cron.
    // Это локальная защита процесса, не межсерверная блокировка.
    if (this.running) return;
    this.running = true;

    try {
      const itemIds = await this.lifecycle.findOpenItemIds();
      for (const itemId of itemIds) {
        try {
          await this.lifecycle.refreshItem(itemId);
        } catch {
          // Не выводим конфигурацию или содержимое договорённостей в журнал.
          this.logger.error(
            `Не удалось обновить бронирования вещи ${itemId}. Повторная попытка — в следующем проходе.`,
          );
        }
      }
    } catch {
      this.logger.error(
        'Не удалось получить вещи с открытыми бронированиями. Повторная попытка — в следующем проходе.',
      );
    } finally {
      this.running = false;
    }
  }
}
