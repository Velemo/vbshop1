# Current tasks
- [x] Add P2P purchases to ADM user history, 30-day site-wallet reporting with previous-period history and manual reset, product sales totals, vb$ transfer history and recipient notifications; authenticated mobile checks passed without financial changes.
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
- [ ] Confirmar uma notificação real ao receber vb$; bloqueado para não transferir saldos existentes sem autorização.
- [x] Notificar utilizadores com notificações ativas quando uma notícia for publicada; gatilho e destinatários ligados às subscrições existentes.
- [x] Adicionar botão opcional com nome e ligação às notícias, acima da descrição; apresentação móvel verificada.
- [x] Adicionar contacto opcional do vendedor às ofertas P2P e mostrá-lo no passo 2; formulário móvel verificado sem criar oferta.
- [x] Adicionar neve leve, sem bloquear cliques, ativável apenas no modo dinâmico; persistência e modo normal verificados.
- [x] Adicionar som ao giro e ao resultado da roleta, sem consumir bilhetes em testes.
- [x] Permitir ao ADM ocultar a quantidade de stock; disponibilidade sem números verificada na página móvel do produto.
- [ ] Validar uma notificação real de notícia e um giro real com som; bloqueado para não enviar alertas de teste nem consumir bilhetes.
- [ ] Verificar compra e confirmação final de uma entrega real; bloqueado para não gastar saldo nem concluir pedidos existentes sem autorização.

## Entregas universais e saída da conta
- [x] Escolha ADM entre Full Entregas e entrega universal; formulário móvel e troca de modos verificados sem guardar produtos nem realizar compras.
- [x] Confirmação antes de sair nas Definições; cancelar e confirmar verificados no telemóvel e em três testes automatizados.
- [ ] Verificar uma compra real com entrega universal; aguarda autorização para criar atividade financeira de teste.
