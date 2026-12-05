# Current tasks
- [ ] Use marchavb.com for referral shares, collapse secondary Profile actions with option B, move appearance to Settings and enforce a 15-day profile-name cooldown.
- [x] Enforce five P2P orders per Maputo day and automatic cancellation after 15 minutes without receipt; existing implementation and 11 rule tests pass.
- [x] Integrate referral rewards in Profile and ADM; authenticated desktop/mobile panels, WhatsApp message, ADM save/readback and server rejection below withdrawal minimum and after linking deadline verified; 8 rule tests pass.
- [ ] Verify new-account reference → first positive deposit → both bonuses → successful withdrawal; blocked by no authorization to create financial test activity or spend real balances.
- [x] Show recipient name in transfer confirmation using a safe recipient lookup; verified with a real recipient without transferring funds.
- [x] Present ADM entry as a function grid, preserving existing screens; checked desktop/mobile.
- [x] Add persistent light/dark choice to Profile; verified after reload.
- [x] Add treasury accounting, purchase credits and funded recharge generation; authenticated tests verify overdraft/zero issuance rejection and anonymous denial.
- [ ] Verify successful purchase → funded code → redemption with real funds; blocked by no authorization to spend existing balances for testing.
- [x] Enforce one active P2P purchase per buyer and preserve previous orders.
- [x] Show P2P receipts and seller approval/cancellation directly in chat; synchronize buyer, seller and ADM.
- [ ] Verify a new P2P payment across buyer and seller accounts; blocked by no approved buyer test session and no permission to alter existing financial orders.
- [ ] Verify ADM account list, public IDs, search/sort, financial history and real ban/unban with existing Cloud data.
- [ ] Google-only sign-in for existing and new Google accounts with existing profiles.
- [ ] Allow vb$ product purchases at 85 MZN per vb$ with atomic, unique ordered delivery to Correio.
- [ ] Let ADM add multiple private text/link/media deliveries per product and see depleted inventory.
- [ ] Keep every page's main content separate from bottom navigation.
- [ ] External database switch is blocked by this project's existing Cloud connection; never expose supplied secret in browser code.

## Pedido atual
- [x] Separar capa sem preço, nomes de opções editáveis e entregas agrupadas por opção; formulário ADM autenticado verificado sem guardar alterações em produtos existentes.
- [x] Aplicar manutenção a todas as imagens e esgotamento apenas à opção sem conteúdos; 11 testes e apresentação mobile/desktop verificados sem erros.
- [ ] Verificar nova gravação e compra com entrega por opção; conta temporária de teste recusada, sem alterar produtos nem gastar saldos existentes.
- [x] Corrigir chaves únicas e guardar conteúdos sem duplicação; duas gravações autenticadas mantêm uma linha atualizada.
- [x] Adicionar Fila de pedidos ADM com respostas e confirmação de entrega.
- [x] Verificar regras e interfaces alteradas: 3 testes, painel autenticado mobile/desktop, janela de confirmação e conversa.
- [ ] Verificar compra e confirmação final de uma entrega real; bloqueado para não gastar saldo nem concluir pedidos existentes sem autorização.
