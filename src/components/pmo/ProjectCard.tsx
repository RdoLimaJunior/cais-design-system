import type { ReactNode } from 'react'
import { IconArchive, IconTrash } from '@tabler/icons-react'
import { formatCurrency, formatPercent } from '../../lib/finance'
import { cn } from '../../lib/utils'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from '../ui/card'
import { Skeleton } from '../ui/skeleton'
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/tooltip'
import { outcomeOf, type ProjectMoney, type ProjectOutcome } from './projectOutcome'
import { ProjectStatusBadge, type ProjectStatus } from './ProjectStatusBadge'

/**
 * Ordem de leitura do card, de cima para baixo, cada parte separada por uma linha: cabeçalho (título, situação, instituto,
 * gestor e as ações) → Execução (meses) → Valores (o saldo que decide e os que o explicam) → Custos incorridos (quanto do
 * teto de 20% já foi usado).
 */

function SectionLabel({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs text-muted-foreground">
      <span className="font-medium tracking-wide uppercase">{children}</span>
      {aside && <span className="tabular-nums">{aside}</span>}
    </div>
  )
}

/* ------------------------------------ Dinheiro ------------------------------------ */

function Money({ value, className }: { value: ProjectMoney; className?: string }) {
  if (value === null) return <Skeleton className="h-5 w-28" />
  if (value === undefined) return <span className="text-muted-foreground">—</span>
  return <span className={cn('tabular-nums', className)}>{formatCurrency(value)}</span>
}

/** Frase curta do desfecho ("déficit de 23,12%") e a explicação completa, usada como `title`. */
function describeOutcome(finalBalance: ProjectMoney, contracted: ProjectMoney): { short: string; full: string } | undefined {
  const outcome = outcomeOf(finalBalance)
  if (!outcome || typeof finalBalance !== 'number') return undefined
  const word = outcome === 'positive' ? 'sobra' : 'déficit'
  if (typeof contracted !== 'number' || contracted <= 0) return { short: word, full: word }
  const percent = formatPercent((Math.abs(finalBalance) / contracted) * 100, 2)
  return { short: `${word} de ${percent}`, full: `${word} de ${percent} do aporte contratado` }
}

const OUTCOME_TEXT: Record<ProjectOutcome, string> = { positive: 'text-success', negative: 'text-destructive' }

export interface ProjectValuesProps {
  /** Como o projeto termina: aporte contratado menos a estimativa ao término. */
  projectedFinalBalance: ProjectMoney
  contractedContribution: ProjectMoney
  /** Taxa do instituto já repassada. */
  instituteFee: ProjectMoney
}

function MoneyRow({ label, value, hint }: { label: string; value: ProjectMoney; hint?: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-muted-foreground" title={hint}>
        {label}
      </dt>
      <dd className="shrink-0 text-right font-medium">
        <Money value={value} />
      </dd>
    </div>
  )
}

/**
 * Dinheiro do projeto: primeiro o saldo que decide (como o projeto termina), em destaque; abaixo, os valores que o explicam.
 */
export function ProjectValues({ projectedFinalBalance, contractedContribution, instituteFee }: ProjectValuesProps) {
  const outcome = outcomeOf(projectedFinalBalance)
  const outcomeText = outcome ? OUTCOME_TEXT[outcome] : undefined
  const description = describeOutcome(projectedFinalBalance, contractedContribution)

  return (
    <section data-slot="project-values">
      <SectionLabel>Valores</SectionLabel>
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Saldo Final Projetado</p>
            <p className={cn('min-h-4 text-xs', outcomeText)} title={description?.full}>
              {description?.short}
            </p>
          </div>
          <div className="shrink-0 text-xl leading-tight font-semibold">
            <Money value={projectedFinalBalance} className={outcomeText} />
          </div>
        </div>
      </div>
      <dl className="mt-4 space-y-2 rounded-md bg-muted/40 p-3 text-sm">
        <MoneyRow label="Aporte Contratado" value={contractedContribution} />
        <MoneyRow label="Taxa Instituto (Repasse)" value={instituteFee} />
      </dl>
    </section>
  )
}

/* ------------------------------------ Meses ------------------------------------ */

export type ProjectMonthState = 'closed' | 'current' | 'open'

export interface ProjectMonth {
  /** Posição do mês no projeto: 1 vira "M1". */
  number: number
  /** Mês e ano por extenso curto, por exemplo "nov/26". */
  label: string
  /** `closed`: mês com fechamento feito; `current`: mês de hoje ainda aberto; `open`: os demais. */
  state: ProjectMonthState
  /** Complemento do tooltip, por exemplo "Fechado em 05/12/2026". */
  detail?: string
}

export interface ProjectMonthsProps {
  months: ProjectMonth[]
  /** Enquanto os fechamentos não chegaram: mostra o mesmo desenho em cinza, com a quantidade certa de meses. */
  loading?: boolean
  /** A consulta falhou: mostra "indisponível" no lugar da contagem. */
  unavailable?: boolean
  /** Número do mês escolhido (M1 = 1). Só tem efeito junto com `onSelect`. */
  selectedNumber?: number
  /** Quando informado, cada mês vira um botão e a seção passa a servir de seletor de mês (por exemplo, na Folha RH). */
  onSelect?: (monthNumber: number) => void
  /** Seleção de vários meses: os escolhidos ficam cheios e `onSelect` serve para marcar e desmarcar cada um. */
  selectedNumbers?: number[]
  /** Meses que não podem ser escolhidos (por exemplo, os fechados na hora de lançar um gasto). */
  disabledNumbers?: number[]
  /** Mostra o título "Execução" e a contagem de meses fechados. Desligue quando o seletor já está dentro de outra barra. */
  showLabel?: boolean
}

const MONTHS_GRID = 'flex flex-wrap gap-0.5'
// Como seletor, cada mês é um alvo de clique: maior e com mais respiro.
const MONTHS_SELECTOR_GRID = 'flex flex-wrap gap-1'

const MONTH_STYLES: Record<ProjectMonthState, string> = {
  closed: 'border-primary bg-primary text-primary-foreground',
  current: 'border-primary bg-background text-primary ring-2 ring-primary/30',
  open: 'border-border bg-background text-muted-foreground',
}

const MONTH_DEFAULT_DETAIL: Record<ProjectMonthState, string> = {
  closed: 'Fechado',
  current: 'Mês atual, ainda não fechado',
  open: 'Não fechado',
}

/** Execução em meses: um quadradinho por mês do projeto (M1, M2...), cheio quando o mês já teve fechamento. Com `onSelect`, é também
 * o seletor de mês: o escolhido ganha um contorno escuro, sem esconder o estado (fechado, atual ou aberto). */
export function ProjectMonths({ months, loading = false, unavailable = false, selectedNumber, selectedNumbers, disabledNumbers = [], onSelect, showLabel = true }: ProjectMonthsProps) {
  const closedCount = months.filter((month) => month.state === 'closed').length
  const summary = loading ? '…' : unavailable ? 'indisponível' : `${closedCount} de ${months.length} meses fechados`

  return (
    <section data-slot="project-months">
      {showLabel && <SectionLabel aside={summary}>Execução</SectionLabel>}
      {loading ? (
        <div className={onSelect ? MONTHS_SELECTOR_GRID : MONTHS_GRID} aria-hidden="true">
          {months.map((month) => (
            <Skeleton key={month.number} className={onSelect ? 'h-8 w-8 rounded' : 'h-6 w-7 rounded'} />
          ))}
        </div>
      ) : (
        <ol className={onSelect ? MONTHS_SELECTOR_GRID : MONTHS_GRID} aria-label={`Meses do projeto: ${closedCount} de ${months.length} fechados`}>
          {months.map((month) => {
            const detail = month.detail ?? MONTH_DEFAULT_DETAIL[month.state]
            const label = `M${month.number}, ${month.label}: ${detail}`
            const cell = cn(
              'flex items-center justify-center rounded border px-0.5 font-medium tabular-nums select-none',
              onSelect ? 'h-8 min-w-8 text-sm' : 'h-6 min-w-7 text-xs',
              MONTH_STYLES[month.state]
            )
            const tooltip = (
              <TooltipContent side="top">
                <p className="text-xs font-medium">
                  M{month.number} · {month.label}
                </p>
                <p className="text-xs">{detail}</p>
              </TooltipContent>
            )
            if (onSelect) {
              const isMultiple = selectedNumbers !== undefined
              const selected = isMultiple ? selectedNumbers.includes(month.number) : month.number === selectedNumber
              const disabled = disabledNumbers.includes(month.number)
              return (
                <li key={month.number}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        aria-label={label}
                        aria-pressed={selected}
                        aria-disabled={disabled || undefined}
                        onClick={() => !disabled && onSelect(month.number)}
                        className={cn(
                          cell,
                          'cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          isMultiple && selected && 'border-primary bg-primary text-primary-foreground',
                          !isMultiple && selected && 'ring-2 ring-foreground ring-offset-1 ring-offset-background',
                          disabled && 'cursor-not-allowed opacity-40'
                        )}
                      >
                        M{month.number}
                      </button>
                    </TooltipTrigger>
                    {tooltip}
                  </Tooltip>
                </li>
              )
            }
            return (
              <Tooltip key={month.number}>
                <TooltipTrigger asChild>
                  <li aria-label={label} className={cn(cell, 'cursor-default')}>
                    M{month.number}
                  </li>
                </TooltipTrigger>
                {tooltip}
              </Tooltip>
            )
          })}
        </ol>
      )}
    </section>
  )
}

/* ------------------------------------ Rubricas ------------------------------------ */

export type RubricTone = 'success' | 'destructive' | 'neutral'

export interface RubricGroup {
  key: string
  /** Texto depois da contagem: "com sobra", "estouradas", "paradas". */
  label: string
  tone: RubricTone
  /** Rubricas do grupo com o valor que o grupo soma, mostradas no tooltip. */
  rubrics: { name: string; value: number }[]
  /** Soma do grupo e como chamá-la no tooltip: "sobra", "estouro", "previsto". */
  total: number
  totalLabel: string
}

export interface ProjectRubricsProps {
  groups: RubricGroup[]
  loading?: boolean
  unavailable?: boolean
}

const RUBRIC_TONE_TEXT: Record<RubricTone, string> = { success: 'text-success', destructive: 'text-destructive', neutral: 'text-foreground' }
const RUBRIC_TONE_DOT: Record<RubricTone, string> = { success: 'bg-success', destructive: 'bg-destructive', neutral: 'bg-foreground' }

function RubricGroupDetail({ group }: { group: RubricGroup }) {
  if (group.rubrics.length === 0) return <p className="text-xs">Nenhuma rubrica neste grupo.</p>
  return (
    <ul className="space-y-1 text-xs">
      {group.rubrics.map((rubric) => (
        <li key={rubric.name} className="flex items-baseline justify-between gap-6">
          <span>{rubric.name}</span>
          <span className="font-semibold tabular-nums">{formatCurrency(rubric.value)}</span>
        </li>
      ))}
      <li className="flex justify-between gap-6 border-t border-border pt-1 text-muted-foreground">
        <span>Total ({group.totalLabel})</span>
        <span className="font-semibold tabular-nums">{formatCurrency(group.total)}</span>
      </li>
    </ul>
  )
}

/**
 * Rubricas com sobra, estouradas e paradas em uma linha, cada um com um ponto colorido; o detalhe de cada grupo aparece ao passar o mouse ou focar.
 * Os três itens aparecem sempre, mesmo com zero, na mesma ordem; em cartão estreito o último pode passar para a linha de baixo.
 */
export function ProjectRubrics({ groups, loading = false, unavailable = false }: ProjectRubricsProps) {
  return (
    <section data-slot="project-rubrics">
      <SectionLabel>Rubricas</SectionLabel>
      {loading ? (
        <div className="flex flex-wrap gap-1.5" aria-hidden="true">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-5 w-20 rounded-full" />
          ))}
        </div>
      ) : unavailable ? (
        <p className="text-xs text-muted-foreground">Não foi possível carregar as rubricas.</p>
      ) : (
        <ul className="flex flex-wrap gap-x-2 gap-y-1 text-xs">
          {groups.map((group) => {
            const isEmpty = group.rubrics.length === 0
            return (
              <li key={group.key}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label={`${group.rubrics.length} ${group.label}. Passe o mouse ou foque para ver as rubricas.`}
                      className="inline-flex cursor-default items-center gap-1 rounded-sm bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span aria-hidden="true" className={cn('size-2 rounded-full', isEmpty ? 'bg-muted-foreground/40' : RUBRIC_TONE_DOT[group.tone])} />
                      <span className={cn('font-semibold tabular-nums', !isEmpty && RUBRIC_TONE_TEXT[group.tone])}>{group.rubrics.length}</span>
                      <span className="text-muted-foreground">{group.label}</span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="max-w-sm">
                    <RubricGroupDetail group={group} />
                  </TooltipContent>
                </Tooltip>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/* ------------------------------- Custos incorridos ------------------------------- */

export interface ProjectIncurredCostsProps {
  /** Custos incorridos em % da base de aportes. `null`: carregando; `undefined`: indisponível. */
  percent: number | null | undefined
  /** Teto de custos incorridos, em % (RN-EX03). */
  limit?: number
  /** Custos incorridos em reais. */
  amount?: number
  /** Quanto o teto permite gastar em reais (teto % da base de aportes). */
  limitAmount?: number
}

/** A barra é o próprio limite: vazia em 0%, cheia ao chegar no teto. */
function incurredFillWidth(percent: number, limit: number): number {
  return limit > 0 ? Math.min(Math.max(percent / limit, 0), 1) * 100 : 100
}

/** Custos incorridos (taxa, fundo de reserva e custos administrativos) contra o teto do projeto: percentual, situação, barra do limite e valores. */
export function ProjectIncurredCosts({ percent, limit = 20, amount, limitAmount }: ProjectIncurredCostsProps) {
  if (percent === null) {
    return (
      <section data-slot="project-incurred-costs" aria-hidden="true">
        <SectionLabel>Custos incorridos</SectionLabel>
        <Skeleton className="h-6 w-full" />
        <Skeleton className="mt-2 h-2 w-full rounded-full" />
        <Skeleton className="mt-2 h-4 w-3/4" />
      </section>
    )
  }

  if (percent === undefined) {
    return (
      <section data-slot="project-incurred-costs">
        <SectionLabel>Custos incorridos</SectionLabel>
        <p className="text-xs text-muted-foreground">Não foi possível carregar os custos incorridos.</p>
      </section>
    )
  }

  const isReached = percent >= limit
  const limitText = formatPercent(limit, 0)
  const description = isReached ? `Limite de ${limitText} atingido` : `Dentro do limite de ${limitText}`
  const hasAmounts = typeof amount === 'number' && typeof limitAmount === 'number'

  return (
    <section data-slot="project-incurred-costs">
      <SectionLabel>Custos incorridos</SectionLabel>
      <div className="flex items-center justify-between gap-3">
        <p className={cn('text-lg leading-tight font-semibold tabular-nums', isReached && 'text-destructive')}>{formatPercent(percent, 1)}</p>
        <Badge variant={isReached ? 'destructive' : 'success'}>{description}</Badge>
      </div>
      <div
        role="meter"
        aria-label="Custos incorridos"
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={Math.min(percent, limit)}
        aria-valuetext={`${formatPercent(percent, 1)} de ${limitText}. ${description}`}
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <div className={cn('h-full rounded-full', isReached ? 'bg-destructive' : 'bg-success')} style={{ width: `${incurredFillWidth(percent, limit)}%` }} />
      </div>
      {hasAmounts && (
        <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
          {formatCurrency(amount)} de {formatCurrency(limitAmount)} permitidos
        </p>
      )}
    </section>
  )
}

/* ------------------------------------- Cartão ------------------------------------- */

export interface ProjectCardProps {
  title: string
  /** Opcional: nas listas já separadas por situação (em execução, em planejamento) o selo seria redundante. */
  status?: ProjectStatus
  /** Projeto arquivado é somente leitura (RN-EX04). */
  archived?: boolean
  /** Projeto crítico (por exemplo, déficit projetado ou teto de custos atingido): ganha um filete vermelho suave na esquerda. */
  critical?: boolean
  institute: string
  /** Gestor responsável; `null` mostra "Sem gestor". */
  manager?: string | null
  /** Vigência do projeto já formatada, por exemplo "12 meses · jan/25 a dez/25". */
  period?: string
  /** Quantidade de colaboradores alocados. */
  collaborators?: number
  /** Quando passado, o número de colaboradores vira um botão (por exemplo, para abrir a equipe do projeto). */
  onCollaboratorsClick?: () => void
  /** Última atualização já formatada, por exemplo "10/11/2026". Aparece no rodapé do cartão. */
  updatedAt?: string
  /** Quem fez a última atualização; sem ele, o rodapé mostra só a data. */
  updatedBy?: string | null
  onOpen: () => void
  /** Omitido quando o usuário não pode arquivar (ou o projeto já está arquivado): o botão some. */
  onArchive?: () => void
  archiving?: boolean
  /** Cadastro guiado ainda não concluído: o cartão ganha o selo "Rascunho" no canto e o título leva a continuar o cadastro. */
  draft?: boolean
  /** Só vale com `draft`. Omitido quando o usuário não pode excluir o rascunho: o botão some. */
  onDeleteDraft?: () => void
  deletingDraft?: boolean
  /** Seções do card, na ordem em que devem aparecer: `ProjectMonths`, `ProjectValues` e `ProjectIncurredCosts`. */
  children?: ReactNode
  className?: string
}

/** Um dado do cabeçalho: rótulo pequeno em cima, valor embaixo. Sem valor, mostra o texto alternativo ou some. */
function HeaderFact({
  label,
  value,
  fallback,
  onClick,
  clickTitle,
  className,
}: {
  label: string
  value?: string
  fallback?: string
  onClick?: () => void
  clickTitle?: string
  className?: string
}) {
  const text = value ?? fallback
  if (!text) return null
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn('truncate text-sm', value ? 'font-medium text-foreground' : 'text-muted-foreground')} title={text}>
        {onClick && value ? (
          <button type="button" onClick={onClick} title={clickTitle} className="rounded-sm text-primary outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {text}
          </button>
        ) : (
          text
        )}
      </dd>
    </div>
  )
}

function IconAction({
  label,
  onClick,
  disabled,
  variant = 'ghost',
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  variant?: 'ghost' | 'destructive'
  children: ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          onClick={onClick}
          disabled={disabled}
          // Perigo: ícone vermelho sem fundo; o fundo vermelho só aparece ao passar o mouse.
          className={cn(variant === 'destructive' && 'text-destructive hover:bg-destructive/10 hover:text-destructive')}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  )
}

/**
 * Cartão de projeto da lista. A moldura cuida da identificação e das ações (ícones no canto; o título também abre o projeto);
 * o miolo vem das seções.
 */
export function ProjectCard({
  title,
  status,
  archived = false,
  critical = false,
  institute,
  manager,
  period,
  collaborators,
  onCollaboratorsClick,
  updatedAt,
  updatedBy,
  onOpen,
  onArchive,
  archiving = false,
  draft = false,
  onDeleteDraft,
  deletingDraft = false,
  children,
  className,
}: ProjectCardProps) {
  return (
    <Card
      data-slot="project-card"
      data-critical={critical || undefined}
      className={cn('gap-4', archived && 'bg-muted/40', critical && 'border-l-4 border-l-destructive/60', className)}
    >
      <CardHeader className="gap-1.5 border-b pb-4">
        <CardTitle className="leading-snug">
          <button type="button" onClick={onOpen} className="line-clamp-2 text-left text-primary">
            {title}
          </button>
        </CardTitle>
        <CardAction className="flex items-center gap-2">
          {draft && !archived && <Badge variant="warning">Rascunho</Badge>}
          {draft && !archived && onDeleteDraft && (
            <IconAction label="Excluir rascunho" onClick={onDeleteDraft} disabled={deletingDraft} variant="destructive">
              <IconTrash aria-hidden="true" />
            </IconAction>
          )}
          {onArchive && !archived && !draft && (
            <IconAction label="Arquivar projeto" onClick={onArchive} disabled={archiving}>
              <IconArchive aria-hidden="true" />
            </IconAction>
          )}
        </CardAction>
        {(status || archived) && (
          <div>
            <ProjectStatusBadge status={status ?? 'Execução'} archived={archived} />
          </div>
        )}
        <dl className="col-span-full mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
          <HeaderFact label="Instituto" value={institute} />
          <HeaderFact label="Gestor" value={manager || undefined} fallback="Sem gestor" />
          <HeaderFact label="Vigência" value={period} className="col-span-2" />
          <HeaderFact
            label="Colaboradores"
            value={typeof collaborators === 'number' ? String(collaborators) : undefined}
            onClick={onCollaboratorsClick}
            clickTitle="Ver os colaboradores do projeto"
          />
        </dl>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col divide-y text-sm [&>*]:py-4 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
        {children}
      </CardContent>
      {updatedAt && (
        <CardFooter className="border-t pt-4 text-xs text-muted-foreground">
          <p>
            Atualizado em <span className="tabular-nums">{updatedAt}</span>
            {updatedBy && (
              <>
                {' '}
                por <span className="font-medium text-foreground">{updatedBy}</span>
              </>
            )}
          </p>
        </CardFooter>
      )}
    </Card>
  )
}
