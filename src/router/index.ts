import { createRouter, createWebHistory } from 'vue-router'

import { TOKEN_KEY } from '@/api/request'

const router = createRouter({
  history: createWebHistory(),
  scrollBehavior: () => ({ top: 0 }),
  routes: [
    { path: '/', redirect: '/library' },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { blank: true },
    },
    {
      path: '/library',
      name: 'library',
      component: () => import('@/views/library/LibraryView.vue'),
      meta: { title: '公共库管理', menuKey: 'library.list' },
    },
    {
      path: '/library/quote/:hotelId',
      name: 'library-quote',
      component: () => import('@/views/library/QuoteView.vue'),
      meta: {
        title: '直连报价',
        menuKey: 'library.list',
        menuPath: '/library',
        parentTitle: '公共库管理',
      },
    },
    {
      path: '/order',
      name: 'order',
      component: () => import('@/views/order/OrderView.vue'),
      meta: { title: '订单管理', menuKey: 'order.list' },
    },
    {
      path: '/supplier',
      name: 'supplier',
      component: () => import('@/views/supplier/SupplierView.vue'),
      meta: { title: '供应商管理', menuKey: 'supplier.list' },
    },
    {
      path: '/distributor',
      name: 'distributor',
      component: () => import('@/views/distributor/DistributorView.vue'),
      meta: { title: '分销商管理', menuKey: 'distributor.list' },
    },
    {
      path: '/account',
      name: 'account',
      component: () => import('@/views/account/AccountView.vue'),
      meta: { title: '账号管理', menuKey: 'account.list' },
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('@/views/NotFoundView.vue'),
    },
  ],
})

/* 只判断本地有没有令牌，真实有效性由后端 401 兜底；
   菜单可见性由后端返回的 menus 决定，前端不另做白名单。 */
router.beforeEach((to) => {
  const logged = Boolean(localStorage.getItem(TOKEN_KEY))

  if (to.meta.blank) {
    if (to.name === 'login' && logged) return { name: 'library' }
    return true
  }

  if (logged) return true

  return { name: 'login', query: { redirect: to.fullPath } }
})

export default router
