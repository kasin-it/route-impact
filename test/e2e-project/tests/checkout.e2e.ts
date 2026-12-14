// Fixture test file; only its hash matters.
test('pays', async ({ app, agent }) => { await app.open('/shop/cart'); await agent.act('check out'); });
