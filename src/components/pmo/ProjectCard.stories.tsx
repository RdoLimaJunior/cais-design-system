import type { Meta, StoryObj } from '@storybook/react-vite'
import { useState } from 'react'
import { expect, fn, userEvent, within } from 'storybook/test'
import {
  ProjectCard,
  ProjectIncurredCosts,
  ProjectMonths,
  ProjectRubrics,
  ProjectValues,
  type ProjectMonth,
  type RubricGroup,
} from './ProjectCard'

const MONTH_LABELS = ['abr/26', 'mai/26', 'jun/26', 'jul/26', 'ago/26', 'set/26', 'out/26', 'nov/26', 'dez/26', 'jan/27', 'fev/27', 'mar/27']

const MONTHS: ProjectMonth[] = MONTH_LABELS.map((label, index) => {
  const number = index + 1
  const state = number <= 2 ? 'closed' : number === 8 ? 'current' : 'open'
  return { number, label, state, detail: state === 'closed' ? `Fechado em 05/${String(number + 4).padStart(2, '0')}/2026` : undefined }
})

const GROUPS: RubricGroup[] = [
  {
    key: 'surplus',
    label: 'com sobra',
    tone: 'success',
    rubrics: [
      { name: 'RH Direto', value: 68_885.06 },
      { name: 'Custos Incorridos pela Instituição', value: 675.84 },
    ],
    total: 69_560.9,
    totalLabel: 'sobra',
  },
  {
    key: 'overrun',
    label: 'estouradas',
    tone: 'destructive',
    rubrics: [
      { name: 'Viagens e Diárias', value: 80_000 },
      { name: 'Equipamentos e Software', value: 6_235.82 },
    ],
    total: 86_235.82,
    totalLabel: 'estouro',
  },
  {
    key: 'idle',
    label: 'paradas',
    tone: 'neutral',
    rubrics: [{ name: 'Serviços de Terceiros', value: 60_000 }],
    total: 60_000,
    totalLabel: 'previsto',
  },
]

const DESCRIPTION = [
  'Cartão de projeto da lista de Projetos. A moldura (`ProjectCard`) mostra quem é o projeto e as ações; o miolo é composto pelas seções `ProjectMonths`, `ProjectValues` e `ProjectRubrics`, que recebem os dados já prontos.',
  '',
  '**Ordem de leitura (cada parte separada por uma linha):** cabeçalho (título em azul, arquivar, instituto, gestor, vigência e colaboradores) e rodapé com a última atualização → Execução (meses) → Valores (saldo final projetado em destaque, depois os valores que o explicam) → Custos incorridos (percentual, situação e barra com o limite de 20%).',
  '',
  '| Elemento | Regra |',
  '| --- | --- |',
  '| Saldo Final Projetado | É o número principal do cartão; a legenda diz o percentual do aporte contratado |',
  '| Quadradinho de mês | Cheio: mês com fechamento feito. Contorno azul: mês atual ainda aberto. Vazio: os demais |',
  '| Valor `null` | Ainda carregando: mostra um espaço cinza do tamanho do valor |',
  '| Valor `undefined` | Indisponível (consulta falhou ou o perfil não acessa): mostra "—" |',
  '| Custos incorridos | A barra é o limite: cheia ao chegar em 20%. Verde abaixo do teto, vermelho a partir dele; mostra também o valor em reais e quanto o teto permite |',
  '| `critical` | Filete vermelho suave na esquerda do cartão, para destacar projetos críticos na lista |',
  '| Colaboradores | Com `onCollaboratorsClick`, o número vira um botão que leva à equipe do projeto |',
  '| Abrir e Arquivar | O título abre o projeto. O ícone de arquivar fica no canto, com tooltip; sem `onArchive`, ele some |',
  '| `draft` | Cadastro ainda não concluído: selo "Rascunho" no canto, à esquerda do ícone de excluir rascunho (`onDeleteDraft`, com tooltip). O título continua abrindo o projeto (a tela leva ao cadastro). O arquivar não aparece em rascunho |',
  '| `status` | Opcional: o selo de situação só aparece quando passado (ou se o projeto está arquivado), porque as listas já separam execução e planejamento |',
  '| Rodapé | `updatedAt` mostra a data da última atualização; com `updatedBy`, acrescenta "por" e o nome |',
].join('\n')

const meta = {
  title: 'Sistemas/PMO/Cartão de projeto',
  component: ProjectCard,
  parameters: { docs: { description: { component: DESCRIPTION } } },
  args: {
    title: 'Projeto Enterprise Space 2026',
    status: 'Execução',
    institute: 'CAIS',
    manager: 'Ana Gestora',
    period: '12 meses · abr/26 a mar/27',
    collaborators: 12,
    onCollaboratorsClick: fn(),
    updatedAt: '10/11/2026',
    onOpen: fn(),
    onArchive: fn(),
  },
  decorators: [
    (Story) => (
      <div className="w-[26rem]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ProjectCard>

export default meta
type Story = StoryObj<typeof meta>

function Sections({ loading = false, deficit = true }: { loading?: boolean; deficit?: boolean }) {
  const finalBalance = loading ? null : deficit ? -101_562.94 : 54_320.1
  const contracted = loading ? null : 439_326.58
  return (
    <>
      <ProjectMonths months={MONTHS} loading={loading} />
      <ProjectValues
        projectedFinalBalance={finalBalance}
        contractedContribution={contracted}
        instituteFee={loading ? null : 42_809.21}
      />
      <ProjectIncurredCosts percent={loading ? null : 19.6} amount={19_600} limitAmount={20_000} />
    </>
  )
}

export const Padrao: Story = {
  render: (args) => (
    <ProjectCard {...args}>
      <Sections />
    </ProjectCard>
  ),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('2 de 12 meses fechados')).toBeInTheDocument()
    await expect(canvas.getByText('12 meses · abr/26 a mar/27')).toBeInTheDocument()
    await expect(canvas.getByText('Dentro do limite de 20%')).toBeInTheDocument()
    await expect(canvas.getByText(/permitidos/)).toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: '12' }))
    await expect(args.onCollaboratorsClick).toHaveBeenCalled()
    await expect(canvas.getByText('Saldo Final Projetado')).toBeInTheDocument()
    await expect(canvas.getByText(/déficit de 23,12%/)).toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: /PROJETO ENTERPRISE SPACE 2026|Projeto Enterprise Space 2026/i }))
    await expect(args.onOpen).toHaveBeenCalled()
    await userEvent.click(canvas.getByRole('button', { name: 'Arquivar projeto' }))
    await expect(args.onArchive).toHaveBeenCalled()
  },
}

export const SaldoFinalPositivo: Story = {
  render: (args) => (
    <ProjectCard {...args}>
      <Sections deficit={false} />
    </ProjectCard>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(/sobra de 12,36%/)).toBeInTheDocument()
  },
}

export const Carregando: Story = {
  render: (args) => (
    <ProjectCard {...args}>
      <Sections loading />
    </ProjectCard>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.queryByText('M1')).not.toBeInTheDocument()
    await expect(canvas.queryByText(/R\$/)).not.toBeInTheDocument()
    // O espaço cinza do valor é uma div: dentro de um <p> o HTML fica inválido.
    await expect(canvasElement.querySelectorAll('p div, p h1, p ul')).toHaveLength(0)
  },
}

export const MesesComoSeletor: Story = {
  render: (args) => {
    const [selected, setSelected] = useState(3)
    return (
      <ProjectCard {...args}>
        <ProjectMonths months={MONTHS} selectedNumber={selected} onSelect={setSelected} />
        <p className="text-xs text-muted-foreground">Mês escolhido: M{selected}</p>
      </ProjectCard>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByRole('button', { name: /^M3,/ })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(canvas.getByRole('button', { name: /^M8,/ }))
    await expect(canvas.getByRole('button', { name: /^M8,/ })).toHaveAttribute('aria-pressed', 'true')
    await expect(canvas.getByRole('button', { name: /^M3,/ })).toHaveAttribute('aria-pressed', 'false')
    await expect(canvas.getByText('Mês escolhido: M8')).toBeInTheDocument()
  },
}

function CartaoComVariosMeses(args: React.ComponentProps<typeof ProjectCard>) {
  const [selected, setSelected] = useState<number[]>([])
  const toggle = (month: number) =>
    setSelected((current) => (current.includes(month) ? current.filter((n) => n !== month) : [...current, month]))
  return (
    <ProjectCard {...args}>
      <ProjectMonths months={MONTHS} selectedNumbers={selected} disabledNumbers={[1]} onSelect={toggle} showLabel={false} />
    </ProjectCard>
  )
}

export const VariosMeses: Story = {
  render: (args) => <CartaoComVariosMeses {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const month = (n: number) => canvas.getByRole('button', { name: new RegExp(`^M${n},`) })
    await userEvent.click(month(3))
    await userEvent.click(month(5))
    await expect(month(3)).toHaveAttribute('aria-pressed', 'true')
    await expect(month(5)).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(month(3))
    await expect(month(3)).toHaveAttribute('aria-pressed', 'false')
    // O mês desabilitado não entra na seleção.
    await userEvent.click(month(1))
    await expect(month(1)).toHaveAttribute('aria-pressed', 'false')
    await expect(month(1)).toHaveAttribute('aria-disabled', 'true')
  },
}

function CartaoComMesesSemTitulo(args: React.ComponentProps<typeof ProjectCard>) {
  const [selected, setSelected] = useState(2)
  return (
    <ProjectCard {...args}>
      <ProjectMonths months={MONTHS} selectedNumber={selected} onSelect={setSelected} showLabel={false} />
    </ProjectCard>
  )
}

export const MesesSemTitulo: Story = {
  render: (args) => <CartaoComMesesSemTitulo {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    // Sem o título "Execução" e sem a contagem de meses fechados: só os botões dos meses (para usar dentro de outra barra).
    const meses = canvasElement.querySelector<HTMLElement>('[data-slot="project-months"]')!
    await expect(within(meses).queryByText('Execução')).not.toBeInTheDocument()
    await expect(within(meses).queryByText(/meses fechados/)).not.toBeInTheDocument()
    await expect(canvas.getByRole('button', { name: /^M2,/ })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(canvas.getByRole('button', { name: /^M5,/ }))
    await expect(canvas.getByRole('button', { name: /^M5,/ })).toHaveAttribute('aria-pressed', 'true')
  },
}

export const ValoresIndisponiveis: Story = {
  render: (args) => (
    <ProjectCard {...args}>
      <ProjectMonths months={MONTHS} unavailable />
      <ProjectValues projectedFinalBalance={undefined} contractedContribution={undefined} instituteFee={undefined} />
      <ProjectIncurredCosts percent={undefined} />
    </ProjectCard>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('indisponível')).toBeInTheDocument()
    await expect(canvas.getByText('Não foi possível carregar os custos incorridos.')).toBeInTheDocument()
  },
}

export const ProjetoCritico: Story = {
  args: { critical: true },
  render: (args) => (
    <ProjectCard {...args}>
      <Sections />
    </ProjectCard>
  ),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('[data-slot="project-card"][data-critical="true"]')).toBeInTheDocument()
  },
}

export const CustosIncorridosNoLimite: Story = {
  render: (args) => (
    <ProjectCard {...args}>
      <ProjectIncurredCosts percent={20.72} amount={202_451.49} limitAmount={195_372.83} />
    </ProjectCard>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Limite de 20% atingido')).toBeInTheDocument()
    await expect(canvas.getByRole('meter', { name: 'Custos incorridos' })).toHaveAttribute('aria-valuenow', '20')
  },
}

export const DetalheDasRubricas: Story = {
  render: (args) => (
    <ProjectCard {...args}>
      <ProjectRubrics groups={GROUPS} />
    </ProjectCard>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.hover(canvas.getByLabelText(/^2 estouradas/))
    await expect((await within(document.body).findAllByText('Viagens e Diárias')).length).toBeGreaterThan(0)
  },
}

export const Arquivado: Story = {
  args: { archived: true, onArchive: undefined },
  render: (args) => (
    <ProjectCard {...args}>
      <Sections deficit={false} />
    </ProjectCard>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Arquivado')).toBeInTheDocument()
    await expect(canvas.queryByRole('button', { name: 'Arquivar projeto' })).not.toBeInTheDocument()
  },
}

export const CadastroEmAndamento: Story = {
  args: { draft: true, onDeleteDraft: fn(), onArchive: undefined },
  render: (args) => (
    <ProjectCard {...args}>
      <Sections />
    </ProjectCard>
  ),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Rascunho')).toBeInTheDocument()
    await expect(canvas.queryByRole('button', { name: 'Arquivar projeto' })).not.toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: 'Excluir rascunho' }))
    await expect(args.onDeleteDraft).toHaveBeenCalled()
  },
}

export const CadastroEmAndamentoSemPermissao: Story = {
  args: { draft: true, onDeleteDraft: undefined, onArchive: undefined },
  render: (args) => (
    <ProjectCard {...args}>
      <Sections />
    </ProjectCard>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('Rascunho')).toBeInTheDocument()
    await expect(canvas.queryByRole('button', { name: 'Excluir rascunho' })).not.toBeInTheDocument()
  },
}

export const SemPermissaoParaArquivar: Story = {
  args: { onArchive: undefined, manager: null },
  render: (args) => (
    <ProjectCard {...args}>
      <Sections />
    </ProjectCard>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.queryByRole('button', { name: 'Arquivar projeto' })).not.toBeInTheDocument()
    await expect(canvas.getByText('Sem gestor')).toBeInTheDocument()
  },
}
