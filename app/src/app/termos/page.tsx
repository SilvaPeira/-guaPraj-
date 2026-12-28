import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Topo } from "@/components/ui";
import { telefoneSuporte } from "@/lib/destino";
import { formatarTelefone, linkWhatsApp } from "@/lib/telefone";

export const metadata: Metadata = { title: "Termos de uso e privacidade" };

/** Quem responde pela AJTech (o "controlador" dos dados, na LGPD). Com o CNPJ, troque o documento. */
const RESPONSAVEL = {
  nome: "AJTech, representada por José da Silva Pereira",
  documento: "CPF 063.518.393-51",
  encarregado: "José da Silva Pereira",
  cidade: "Canaã dos Carajás - PA",
};
const ATUALIZADO_EM = "28/12/2026";

function Secao({ n, titulo, children }: { n: number; titulo: string; children: ReactNode }) {
  return (
    <section className="pilha" aria-labelledby={`s${n}`}>
      <h2 id={`s${n}`} className="titulo-secao">
        {n}. {titulo}
      </h2>
      {children}
    </section>
  );
}

export default function Termos() {
  const suporte = telefoneSuporte();
  return (
    <>
      <Topo titulo="Termos de uso e privacidade" voltar="/" />
      <main className="conteudo">
        <article className="cartao pilha text-[15px] leading-relaxed">
          <p className="text-sm text-tinta-suave">Atualizado em {ATUALIZADO_EM}. Ao criar uma conta, você concorda com estes termos.</p>

          <nav aria-label="Seções" className="text-sm">
            <ol className="list-decimal pl-5">
              {["Quem cuida dos seus dados", "O que é a AJTech", "Sua conta", "Pedidos e entregas", "Pagamentos", "Planos mensais", "Bebidas alcoólicas", "Distribuidoras", "Seus dados (LGPD)", "Seus direitos e excluir a conta", "Limites de responsabilidade", "Mudanças e foro"].map((t, i) => (
                <li key={t}>
                  <a href={`#s${i + 1}`} className="text-verde underline">
                    {t}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <Secao n={1} titulo="Quem cuida dos seus dados">
            <ul className="list-disc pl-5">
              <li>
                <b>Controlador:</b> {RESPONSAVEL.nome}, {RESPONSAVEL.documento}, {RESPONSAVEL.cidade}.
              </li>
              <li>
                <b>Encarregado pelo tratamento de dados (art. 41 da LGPD):</b> {RESPONSAVEL.encarregado}.
              </li>
              <li>
                <b>Canal de atendimento:</b>{" "}
                {suporte ? (
                  <a href={linkWhatsApp(suporte, "Olá! Tenho uma dúvida sobre a AJTech.")} className="text-verde underline" target="_blank" rel="noreferrer">
                    WhatsApp {formatarTelefone(suporte)}
                  </a>
                ) : (
                  "WhatsApp de suporte, no link da tela de entrar"
                )}
                , o número oficial da AJTech.
              </li>
            </ul>
          </Secao>

          <Secao n={2} titulo="O que é a AJTech">
            <p>
              A AJTech é uma plataforma que conecta famílias a distribuidoras de água, gás, gelo e bebidas da cidade. Quem vende, emite a
              nota fiscal e entrega é a distribuidora que você escolher. A AJTech organiza os pedidos, os planos mensais, a agenda de
              entregas e os pagamentos feitos pelo app.
            </p>
          </Secao>

          <Secao n={3} titulo="Sua conta">
            <ul className="list-disc pl-5">
              <li>A conta é pessoal e ligada ao seu número de celular. Use dados verdadeiros e mantenha o endereço atualizado.</li>
              <li>Guarde a sua senha. Depois de 5 tentativas erradas, a conta fica bloqueada por um tempo, para sua proteção.</li>
              <li>Você continua conectado no aparelho por até 60 dias, a menos que saia antes.</li>
              <li>Podemos suspender contas usadas para fraude, pedidos falsos ou desrespeito a entregadores e lojas.</li>
            </ul>
          </Secao>

          <Secao n={4} titulo="Pedidos e entregas">
            <ul className="list-disc pl-5">
              <li>Preços, produtos, horários e área de entrega são definidos por cada distribuidora e aparecem antes de você confirmar.</li>
              <li>O pedido só está garantido quando a loja confirma. Você acompanha cada etapa no app.</li>
              <li>Você pode cancelar pelo app enquanto a loja ainda não confirmou. Depois disso, combine direto com a loja.</li>
              <li>Casco (vasilhame retornável): a troca é 1 por 1. Sem casco para trocar, o vasilhame é cobrado no pedido.</li>
              <li>Problemas com o produto (lacre, validade, qualidade) devem ser tratados com a distribuidora, que é a vendedora. Se ela não resolver, fale com o suporte.</li>
            </ul>
          </Secao>

          <Secao n={5} titulo="Pagamentos">
            <ul className="list-disc pl-5">
              <li>Você escolhe pagar na entrega (dinheiro, Pix ou cartão na maquininha da loja) ou pelo app, quando a loja oferece.</li>
              <li>No Pix pela chave da loja, o dinheiro vai direto para a distribuidora.</li>
              <li>Pagamentos pelo app são processados pelo Mercado Pago. A AJTech não vê nem guarda os dados do seu cartão.</li>
              <li>Estornos de pedidos cancelados seguem as regras do meio de pagamento usado.</li>
            </ul>
          </Secao>

          <Secao n={6} titulo="Planos mensais">
            <ul className="list-disc pl-5">
              <li>O plano é contado em galões por mês e cobrado no início de cada ciclo, pelo valor mostrado ao assinar.</li>
              <li>Você pode pular uma entrega até a véspera, pedir galão extra, pausar ou cancelar sem multa. O cancelamento vale até o fim do mês já pago.</li>
              <li>Galões não usados acumulam para o mês seguinte, até o limite definido pela loja.</li>
              <li>Você assina um plano por vez. Para trocar de loja, cancele o plano atual.</li>
            </ul>
          </Secao>

          <Secao n={7} titulo="Bebidas alcoólicas">
            <p>
              A venda de bebidas alcoólicas é proibida para menores de 18 anos (Estatuto da Criança e do Adolescente, art. 243). Ao
              pedir, você declara ter 18 anos ou mais, e o entregador confere um documento com foto. Sem documento, o item alcoólico não é
              entregue.
            </p>
          </Secao>

          <Secao n={8} titulo="Distribuidoras">
            <ul className="list-disc pl-5">
              <li>Só entram lojas aprovadas pela AJTech que vendem água com o Selo Fiscal de Controle e Qualidade do Pará (Lei Estadual 9.084/2020).</li>
              <li>A loja é responsável pela qualidade e validade dos produtos e vasilhames, pela nota fiscal, pelos preços que cadastra e pelos horários que combina.</li>
              <li>Para vender gás de cozinha (GLP) pelo app, a loja declara ter autorização da ANP (Agência Nacional do Petróleo) para revenda de GLP, válida e em dia, e pode informar o número da autorização. A loja é a única responsável pela veracidade dessa declaração, pelo armazenamento, transporte e manuseio seguros dos botijões e pelo cumprimento das normas da ANP. A AJTech pode pedir comprovação e suspender a venda de gás da loja a qualquer momento.</li>
              <li>A loja usa os dados dos clientes só para atender os pedidos feitos pelo app, sem repassar a terceiros nem usar para outros fins.</li>
              <li>A loja se cadastra com o CNPJ (o MEI também tem CNPJ). O negócio que ainda não tem CNPJ pode se cadastrar com o nome completo e o CPF do responsável, que aceita uma declaração de que as informações são verdadeiras e de que responde pessoalmente pelos produtos e pelas entregas. Sem CNPJ, a loja não pode vender bebida alcoólica, porque o alvará exige CNPJ.</li>
              <li>A loja nova tem 30 dias de teste grátis, com implantação assistida: a equipe da AJTech orienta e acompanha os cadastros iniciais da loja (catálogo, preços, área e horários de entrega, formas de pagamento, planos e entregadores), sem custo adicional. As informações cadastradas e a operação da loja continuam sob responsabilidade da distribuidora.</li>
              <li>Após o teste grátis, a loja paga à AJTech a mensalidade do plano escolhido. Sem pagamento em dia, a loja sai do ar para clientes novos até pagar; os planos e entregas que já existem continuam.</li>
              <li>No plano com limite de assinantes, a loja pode ligar a opção de receber assinantes além do limite. Nesse caso, a AJTech cobra da loja, por mês, um percentual do valor do plano de cada assinante acima do limite, mostrado em Meu plano antes de a loja aceitar. O valor é registrado quando começa o mês de cada cliente e entra na mensalidade seguinte da loja; o cliente não paga nada a mais. A loja pode desligar quando quiser: novos assinantes acima do limite deixam de entrar, e os que já entraram continuam, com a cobrança, até caberem no limite. Mudança no percentual é avisada antes e só vale depois da próxima mensalidade paga.</li>
              <li>Nas vendas avulsas pagas pelo app (Mercado Pago), a AJTech fica com uma taxa por venda, informada na página Pagamentos da loja e descontada automaticamente pelo Mercado Pago. Nos planos, a loja recebe o valor inteiro.</li>
            </ul>
          </Secao>

          <Secao n={9} titulo="Seus dados (LGPD)">
            <p>Seguimos a Lei Geral de Proteção de Dados (Lei 13.709/2018). Veja o que guardamos e por quê:</p>
            <ul className="list-disc pl-5">
              <li><b>Nome, celular e senha</b> (a senha fica embaralhada, ninguém consegue lê-la): para criar e proteger a sua conta.</li>
              <li><b>Endereço e ponto no mapa</b>: para mostrar as lojas que atendem você e para a entrega.</li>
              <li><b>CNPJ da distribuidora ou, se ela não tiver, nome completo e CPF do responsável</b>, com a data do aceite da declaração: para identificar quem responde pela loja. O CPF só é visto pela equipe da AJTech e não aparece para os clientes.</li>
              <li><b>Número de moradores</b> (sem nomes): para sugerir o tamanho do plano.</li>
              <li><b>Pedidos, planos e pagamentos</b>: para cumprir o que você contratou e por obrigações fiscais.</li>
              <li><b>Avisos e aparelhos inscritos</b>: para enviar notificações de pedidos, só se você ligar os avisos.</li>
              <li><b>Registros de erro</b> do sistema: para corrigir falhas e manter a segurança.</li>
            </ul>
            <p>Com quem os dados são compartilhados, só no necessário:</p>
            <ul className="list-disc pl-5">
              <li>a distribuidora que você escolheu, que vê nome, celular, endereço e o pedido para entregar;</li>
              <li>o Mercado Pago, para pagamentos pelo app;</li>
              <li>serviços que mantêm o app no ar: hospedagem (Vercel), banco de dados (Neon) e mapas (OpenStreetMap), que podem processar dados fora do Brasil com proteção adequada.</li>
            </ul>
            <p>Não vendemos os seus dados e não os usamos para propaganda de terceiros. Usamos um cookie apenas para manter você conectado, sem cookies de rastreamento.</p>
          </Secao>

          <Secao n={10} titulo="Seus direitos e excluir a conta">
            <ul className="list-disc pl-5">
              <li>Você pode confirmar se tratamos seus dados, pedir acesso, correção, cópia ou portabilidade, saber com quem foram compartilhados e retirar um consentimento.</li>
              <li>Fale com o encarregado pelo canal da seção 1. Respondemos em até 15 dias. Se achar que seus direitos não foram respeitados, você também pode reclamar à ANPD (Autoridade Nacional de Proteção de Dados), em gov.br/anpd.</li>
              <li>
                Para excluir a conta, vá em <b>Conta → Excluir minha conta</b>. Antes, cancele o plano mensal e espere os pedidos em andamento
                terminarem.
              </li>
              <li>Ao excluir, apagamos nome, celular, senha, rua, número, ponto no mapa, avisos e aparelhos inscritos. Os pedidos antigos ficam com a loja, só com bairro e cidade, por obrigação fiscal.</li>
              <li>Contas de lojas e entregadores são encerradas pelo suporte.</li>
            </ul>
          </Secao>

          <Secao n={11} titulo="Limites de responsabilidade">
            <ul className="list-disc pl-5">
              <li>A AJTech faz o possível para manter o app no ar, mas pode haver pausas para manutenção ou falhas de internet.</li>
              <li>A venda é feita pela distribuidora. A AJTech responde pela plataforma e ajuda a resolver problemas, sem prejuízo dos seus direitos pelo Código de Defesa do Consumidor.</li>
            </ul>
          </Secao>

          <Secao n={12} titulo="Mudanças e foro">
            <ul className="list-disc pl-5">
              <li>Podemos atualizar estes termos. Mudanças importantes serão avisadas no app antes de valer.</li>
              <li>Fica eleito o foro da comarca de {RESPONSAVEL.cidade}, sem prejuízo do direito do consumidor de usar o foro do próprio domicílio.</li>
            </ul>
          </Secao>
        </article>
      </main>
    </>
  );
}
