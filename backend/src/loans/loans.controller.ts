import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthGuard } from '../auth/guards/auth.guard';
import type { AuthRequest } from '../auth/guards/auth.guard';
import { CreateLoanDto } from './create-loan.dto';
import { LoanResponseDto, LoansPageDto } from './loan-response.dto';
import { LoansQueryDto } from './loans-query.dto';
import { LoansService } from './loans.service';

@ApiTags('Бронирование')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Требуется действующий JWT' })
@UseGuards(AuthGuard)
@Controller('loans')
export class LoansController {
  constructor(private readonly loansService: LoansService) {}

  @ApiOperation({
    summary: 'Запросить бронь одного экземпляра у принятого друга',
    description:
      'Даты считаются по Иркутску, начало — не раньше завтра, последний день включён. ' +
      'Запрос получает pending и не резервирует экземпляр. ' +
      'Срок ответа — 24 часа, но не позднее 00:00 первого дня брони.',
  })
  @ApiCreatedResponse({ type: LoanResponseDto })
  @ApiBadRequestResponse({
    description: 'Некорректные данные, даты или собственная вещь',
  })
  @ApiNotFoundResponse({ description: 'Вещь не найдена или недоступна' })
  @Header('Cache-Control', 'private, no-store')
  @Post()
  create(@Req() request: AuthRequest, @Body() dto: CreateLoanDto) {
    return this.loansService.create(this.userId(request), dto);
  }

  @ApiOperation({
    summary: 'Свои договорённости: беру у друзей и одалживаю свои вещи',
    description:
      'Только договорённости текущего пользователя, включая завершённые и отменённые. ' +
      'Удаление дружбы и архивирование вещи не закрывают доступ участникам.',
  })
  @ApiOkResponse({ type: LoansPageDto })
  @ApiBadRequestResponse({ description: 'Некорректные фильтры или пагинация' })
  @Header('Cache-Control', 'private, no-store')
  @Get()
  findAllOwn(@Req() request: AuthRequest, @Query() query: LoansQueryDto) {
    return this.loansService.findAllOwn(this.userId(request), query);
  }

  @ApiOperation({
    summary: 'Договорённость по ID, только для владельца или заёмщика',
  })
  @ApiOkResponse({ type: LoanResponseDto })
  @ApiBadRequestResponse({ description: 'ID должен быть целым числом' })
  @ApiNotFoundResponse({
    description:
      'Договорённость не найдена или пользователь не участвует в ней',
  })
  @Header('Cache-Control', 'private, no-store')
  @Get(':id')
  findOneOwn(
    @Req() request: AuthRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.loansService.findOneOwn(this.userId(request), id);
  }

  @ApiOperation({
    summary: 'Подтвердить запрос на бронь, только владелец',
    description:
      'Только pending с неистёкшим сроком ответа, до начала периода. ' +
      'Проверяется доступность на всём включённом периоде с учётом просрочек. ' +
      'Ответ confirmed сохраняет приоритет confirmed_at; выдача здесь не запускается.',
  })
  @ApiOkResponse({ type: LoanResponseDto })
  @ApiForbiddenResponse({ description: 'Ответить может только владелец вещи' })
  @ApiNotFoundResponse({
    description: 'Договорённость не найдена или недоступна',
  })
  @ApiConflictResponse({
    description:
      'Запрос обработан, срок истёк, вещь архивирована или экземпляров недостаточно',
  })
  @Header('Cache-Control', 'private, no-store')
  @Patch(':id/confirm')
  confirm(@Req() request: AuthRequest, @Param('id', ParseIntPipe) id: number) {
    return this.loansService.confirm(this.userId(request), id);
  }

  @ApiOperation({
    summary: 'Отклонить запрос на бронь, только владелец',
    description:
      'Только pending с действующим сроком ответа. Статус — rejected.',
  })
  @ApiOkResponse({ type: LoanResponseDto })
  @ApiForbiddenResponse({ description: 'Ответить может только владелец вещи' })
  @ApiNotFoundResponse({
    description: 'Договорённость не найдена или недоступна',
  })
  @ApiConflictResponse({
    description: 'Запрос уже обработан или срок ответа истёк',
  })
  @Header('Cache-Control', 'private, no-store')
  @Patch(':id/reject')
  reject(@Req() request: AuthRequest, @Param('id', ParseIntPipe) id: number) {
    return this.loansService.reject(this.userId(request), id);
  }

  @ApiOperation({
    summary: 'Отменить будущую бронь или ожидание задержанного экземпляра',
    description:
      'До начала — pending/confirmed. После начала — только не выданная ' +
      'из-за задержки confirmed или предложение awaiting_response. Статус — cancelled. ' +
      'Удаление дружбы или архивирование не запрещает отмену. ' +
      'Активную выдачу отменить нельзя, нужен возврат владельцем.',
  })
  @ApiOkResponse({ type: LoanResponseDto })
  @ApiForbiddenResponse({ description: 'Отменить может только заёмщик' })
  @ApiNotFoundResponse({
    description: 'Договорённость не найдена или недоступна',
  })
  @ApiConflictResponse({
    description: 'Недопустимый статус или период уже начался',
  })
  @Header('Cache-Control', 'private, no-store')
  @Patch(':id/cancel')
  cancel(@Req() request: AuthRequest, @Param('id', ParseIntPipe) id: number) {
    return this.loansService.cancel(this.userId(request), id);
  }

  @ApiOperation({
    summary: 'Вещь вернули (подтверждает владелец)',
    description:
      'Владелец подтверждает, что вещь вернули. Доступно для active, ' +
      'включая ранний возврат и просрочку. Дата возврата — ' +
      'сегодня по Иркутску. После освобождения экземпляр предлагается ' +
      'ожидающему другу по приоритету confirmed_at. Даты его брони не сдвигаются.',
  })
  @ApiOkResponse({ type: LoanResponseDto })
  @ApiForbiddenResponse({
    description: 'Подтвердить, что вещь вернули, может только владелец',
  })
  @ApiNotFoundResponse({
    description: 'Договорённость не найдена или недоступна',
  })
  @ApiConflictResponse({
    description: 'Вещь не выдана или уже возвращена',
  })
  @Header('Cache-Control', 'private, no-store')
  @Patch(':id/return')
  returnLoan(
    @Req() request: AuthRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.loansService.returnLoan(this.userId(request), id);
  }

  @ApiOperation({
    summary: 'Принять предложение оставшегося срока, только заёмщик',
    description:
      'Только действующее awaiting_response. Начинает пользование (active), ' +
      'сохраняя исходные issued_at, due_at и confirmed_at. ' +
      'Для отказа используйте PATCH /loans/:id/cancel.',
  })
  @ApiOkResponse({ type: LoanResponseDto })
  @ApiForbiddenResponse({ description: 'Отвечает только заёмщик' })
  @ApiNotFoundResponse({
    description: 'Договорённость не найдена или недоступна',
  })
  @ApiConflictResponse({
    description: 'Предложение отсутствует или срок ответа истёк',
  })
  @Header('Cache-Control', 'private, no-store')
  @Patch(':id/accept-remaining')
  acceptRemaining(
    @Req() request: AuthRequest,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.loansService.acceptRemaining(this.userId(request), id);
  }

  private userId(request: AuthRequest): number {
    if (!request.user) {
      throw new UnauthorizedException('Требуется авторизация');
    }

    return request.user.sub;
  }
}
