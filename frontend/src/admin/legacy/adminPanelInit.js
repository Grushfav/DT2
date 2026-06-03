/**
 * Admin panel logic (from backend/admin.html).
 * Initialized after React mounts AdminPanel markup.
 */
import { io } from 'socket.io-client'

export function initAdminPanel(deps = {}) {
  const navigate = deps.navigate || (() => {})
  const navigateToPublicSite = deps.goToPublicSite || (() => { window.location.href = '/' })
  const logout = deps.logout || (() => {})
  const intervals = []

  function trackInterval(id) {
    intervals.push(id)
    return id
  }

  function $(id){return document.getElementById(id)}
        function sameId(a, b) {
          if (a == null || b == null) return false
          return String(a) === String(b)
        }
        /** Format API/DB dates for <input type="date"> (YYYY-MM-DD). */
        function normalizeDateInput(value) {
          if (value == null || value === '') return ''
          if (value instanceof Date) {
            const y = value.getUTCFullYear()
            const m = String(value.getUTCMonth() + 1).padStart(2, '0')
            const d = String(value.getUTCDate()).padStart(2, '0')
            return `${y}-${m}-${d}`
          }
          const s = String(value)
          const iso = s.match(/(\d{4}-\d{2}-\d{2})/)
          return iso ? iso[1] : s.slice(0, 10)
        }
        function parseJsonArray(value) {
          if (value == null) return []
          if (Array.isArray(value)) return value
          if (typeof value === 'string') {
            try {
              const parsed = JSON.parse(value)
              return Array.isArray(parsed) ? parsed : []
            } catch {
              return []
            }
          }
          return []
        }
        function setAdminFormPanel(panelId, visible) {
          const panel = $(panelId)
          if (!panel) return
          panel.hidden = !visible
          if (visible) panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
        }
        // Auto-detect API base URL - admin.html is served from the backend, so use current origin
        function getApiBase() {
          return deps.apiBase || ''
        }
        function apiUrl(path){
          const base = getApiBase()
          return base.replace(/\/$/,'') + path
        }
        function headers(includeContentType = true){ 
          const token = localStorage.getItem('auth_token')
          const headersObj = {}
          if (includeContentType) {
            headersObj['Content-Type'] = 'application/json'
          }
          if (token) {
            headersObj['Authorization'] = `Bearer ${token}`
          }
          return headersObj
        }
  
        function uploadHeaders() {
          const headersObj = {}
          const token = localStorage.getItem('auth_token')
          if (token) {
            headersObj['Authorization'] = `Bearer ${token}`
          }
          return headersObj
        }
        const ADMIN_VIEWS = ['dashboard', 'chat', 'requests', 'packages', 'trips', 'calendar', 'crazy-deals', 'destinations', 'testimonials', 'users', 'activity']
  
        function setNavBadge(elId, count) {
          const el = $(elId)
          if (!el) return
          if (count > 0) {
            el.textContent = count > 99 ? '99+' : String(count)
            el.style.display = 'inline-flex'
          } else {
            el.style.display = 'none'
          }
        }
  
        function dockChatPanel() {
          loadChatConversations()
        }

        function undockChatPanel() {
          /* Chat lives in #view-chat only — no floating rail */
        }
  
        const VIEW_LOADERS = {
          dashboard: () => updateStats(),
          chat: () => dockChatPanel(),
          requests: () => fetchRequests(),
          packages: () => fetchPackages(),
          trips: () => fetchTrips(),
          calendar: () => fetchCalendarDeals(),
          'crazy-deals': () => fetchDeals(),
          destinations: () => fetchDests(),
          testimonials: () => fetchTestimonials(),
          users: () => fetchUsers(),
          activity: () => fetchActivityLog()
        }
  
        const VIEW_META = {
          dashboard: { title: 'Dashboard', subtitle: 'Platform overview and quick actions' },
          chat: { title: 'Live Chat', subtitle: 'Support conversations with customers' },
          requests: { title: 'Requests', subtitle: 'Booking leads and form submissions' },
          packages: { title: 'Packages', subtitle: 'Featured travel packages' },
          trips: { title: 'Travel Buddy', subtitle: 'Group trips and shared experiences' },
          calendar: { title: 'Calendar Deals', subtitle: 'Date-based getaway promotions' },
          'crazy-deals': { title: 'Crazy Deals', subtitle: 'Homepage promotional offers' },
          destinations: { title: 'Destinations', subtitle: 'Affordable destinations fly list' },
          testimonials: { title: 'Testimonials', subtitle: 'Review and approve customer stories' },
          users: { title: 'Users', subtitle: 'Registered accounts and profiles' },
          activity: { title: 'Activity Log', subtitle: 'Audit trail of admin actions' }
        }
  
        function showView(name) {
          if (!ADMIN_VIEWS.includes(name)) name = 'dashboard'
          document.querySelectorAll('.admin-view').forEach(v => v.classList.remove('active'))
          document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'))
          const viewEl = $('view-' + name)
          if (viewEl) viewEl.classList.add('active')
          const link = document.querySelector(`.sidebar-link[data-view="${name}"]`)
          if (link) link.classList.add('active')
          const meta = VIEW_META[name] || VIEW_META.dashboard
          if ($('topbarTitle')) $('topbarTitle').textContent = meta.title
          if ($('topbarSubtitle')) $('topbarSubtitle').textContent = meta.subtitle
          document.title = meta.title + ' · BT2'
          document.body.classList.remove('rail-open')
          document.body.classList.toggle('chat-view-active', name === 'chat')
          if (name === 'chat') {
            dockChatPanel()
          }
          if (location.hash !== '#' + name) {
            history.replaceState(null, '', '#' + name)
          }
          const loader = VIEW_LOADERS[name]
          if (loader) loader()
        }
        window.showView = showView
  
        function initAdminRouter() {
          const hash = (location.hash || '#dashboard').replace(/^#/, '')
          showView(ADMIN_VIEWS.includes(hash) ? hash : 'dashboard')
          const mobileNav = $('btnMobileNav')
          if (mobileNav) {
            mobileNav.addEventListener('click', () => {
              document.body.classList.toggle('rail-open')
            })
          }
        }
        window.addEventListener('hashchange', () => {
          const hash = (location.hash || '#dashboard').replace(/^#/, '')
          if (ADMIN_VIEWS.includes(hash)) showView(hash)
        })
  
        // Update stats
        async function updateStats() {
          try {
            const pkgsRes = await fetch(apiUrl('/api/packages'))
            if (pkgsRes.ok) {
              const pkgs = await pkgsRes.json()
              $('statPackages').textContent = pkgs.length || 0
            }
  
            const reqRes = await fetch(apiUrl('/api/requests'), { headers: headers() })
            if (reqRes.ok) {
              const reqs = await reqRes.json()
              const total = Array.isArray(reqs) ? reqs.length : 0
              const pending = Array.isArray(reqs) ? reqs.filter(r => r.status === 'pending').length : 0
              $('statRequests').textContent = pending
              const meta = $('statRequestsMeta')
              if (meta) {
                meta.textContent = total > pending ? `${total} total` : total > 0 ? 'All caught up' : ''
              }
              const reqCard = $('statRequests')?.closest('.stat-card')
              if (reqCard) {
                reqCard.classList.toggle('stat-card--attention', pending > 0)
              }
              setNavBadge('badgeRequests', pending)
            }
  
            const tripsRes = await fetch(apiUrl('/api/travel-trips'), { headers: headers() })
            if (tripsRes.ok) {
              const trips = await tripsRes.json()
              $('statTrips').textContent = trips.length || 0
            }
  
            const chatRes = await fetch(apiUrl('/api/chat/messages'), { headers: headers() })
            if (chatRes.ok) {
              const messages = await chatRes.json()
              const sessions = new Set(messages.map(m => m.session_id))
              $('statChatSessions').textContent = sessions.size || 0
            }
  
            const testimonialsRes = await fetch(apiUrl('/api/testimonials/all'), { headers: headers() })
            if (testimonialsRes.ok) {
              const testimonials = await testimonialsRes.json()
              $('testimonialsCount').textContent = testimonials.length || 0
              const pendingT = Array.isArray(testimonials) ? testimonials.filter(t => t.status === 'pending').length : 0
              setNavBadge('badgeTestimonials', pendingT)
            }
          } catch (err) {
            console.error('Failed to update stats:', err)
          }
        }
  
        async function fetchPackages(){
          try {
            const res = await fetch(apiUrl('/api/packages'))
            if (!res.ok) throw new Error('Failed to fetch packages')
            const data = await res.json()
            const list = $('packagesList')
            list.innerHTML = ''
            if (data.length === 0) {
              list.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📦</div><h4>No packages found</h4><p>Click <strong>Create New</strong> above to add your first package</p></div>'
              return
            }
            data.forEach(p=>{
              const div = document.createElement('div')
              div.className = 'list-item'
              const imgCount = Array.isArray(p.images) ? p.images.length : (p.img ? 1 : 0)
              div.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: start;">
                  <div>
                    <strong style="color: #e6eef6;">${p.code}</strong> — ${p.title}
                    <div style="font-size: 12px; color: #94a3b8; margin-top: 4px;">
                      ${p.nights} nights • ${p.price} • ${imgCount} image${imgCount !== 1 ? 's' : ''}
                    </div>
                  </div>
                </div>
              `
              div.onclick = ()=> selectPackage(p)
              if (selectedPackage && sameId(selectedPackage.id, p.id)) {
                div.classList.add('selected')
              }
              list.appendChild(div)
            })
            updateStats()
          } catch (err) {
            $('packagesList').innerHTML = `<div class="empty-state" style="color: #ef4444;"><h4>Error</h4><p>${err.message}</p></div>`
          }
        }
  
        let selectedPackage = null
        let packageImageFiles = []
        let packageFormMode = null // 'create' | 'edit'

        function getPackageImages(pkg) {
          if (!pkg) return []
          let images = pkg.images
          if (typeof images === 'string') {
            try { images = JSON.parse(images) } catch { images = [] }
          }
          if (Array.isArray(images) && images.length) {
            return images.filter(Boolean)
          }
          if (pkg.img) return [pkg.img]
          return []
        }

        function renderPackageCurrentImages() {
          const currentDiv = $('pkgCurrentImages')
          if (!currentDiv) return
          if (!selectedPackage || packageFormMode !== 'edit') {
            currentDiv.innerHTML = ''
            return
          }
          const currentImages = getPackageImages(selectedPackage)
          if (currentImages.length === 0) {
            currentDiv.innerHTML = '<p class="field-hint">No saved images. Upload at least one before saving.</p>'
            return
          }
          currentDiv.innerHTML = `
            <p class="field-hint" style="margin-bottom:8px">Saved images — click × to remove, then save the package.</p>
            <div class="image-preview-grid">
              ${currentImages.map((url, i) => `
                <div class="image-preview">
                  <img src="${url}" alt="" />
                  <button type="button" class="image-preview-remove" data-pkg-saved-index="${i}" aria-label="Remove saved image">×</button>
                </div>
              `).join('')}
            </div>`
        }

        function removeSavedPackageImage(index) {
          if (!selectedPackage || packageFormMode !== 'edit') return
          const images = getPackageImages(selectedPackage)
          if (index < 0 || index >= images.length) return
          if (!confirm('Remove this image from the package?')) return
          images.splice(index, 1)
          selectedPackage.images = images
          selectedPackage.img = images[0] || ''
          renderPackageCurrentImages()
        }

        function clearPackageFormFields() {
          $('pkgCode').value = ''
          $('pkgTitle').value = ''
          $('pkgNights').value = ''
          $('pkgPrice').value = ''
          $('pkgTripDetails').value = ''
          $('pkgIncludesFlights').checked = false
          $('pkgIncludesHotel').checked = true
          $('pkgIncludesMeal').checked = false
          $('pkgIncludesVehicle').checked = false
          packageImageFiles = []
          $('pkgImages').value = ''
          updateImagePreview()
          $('pkgCurrentImages').innerHTML = ''
        }

        function setPackageFormVisible(visible) {
          const panel = $('packageFormPanel')
          if (!panel) return
          panel.hidden = !visible
          if (visible) {
            panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
          }
        }

        function hidePackageForm() {
          packageFormMode = null
          setPackageFormVisible(false)
        }

        function openPackageCreateForm() {
          selectedPackage = null
          packageFormMode = 'create'
          clearPackageFormFields()
          $('packageFormTitle').textContent = 'New package'
          $('packageFormHint').textContent = 'Fill in the details and upload at least one image.'
          $('savePkg').textContent = '💾 Create Package'
          setPackageFormVisible(true)
          fetchPackages()
        }

        function populatePackageForm(p) {
          $('pkgCode').value = p.code || ''
          $('pkgTitle').value = p.title || ''
          $('pkgNights').value = p.nights || ''
          $('pkgPrice').value = p.price || ''
          $('pkgTripDetails').value = p.trip_details || ''
          const inclusions = p.inclusions || { flights: true, hotel: true, meal: false, vehicle: false }
          $('pkgIncludesFlights').checked = inclusions.flights || false
          $('pkgIncludesHotel').checked = inclusions.hotel !== false
          $('pkgIncludesMeal').checked = inclusions.meal || false
          $('pkgIncludesVehicle').checked = inclusions.vehicle || false
          packageImageFiles = []
          $('pkgImages').value = ''
          updateImagePreview()
          renderPackageCurrentImages()
        }

        function openPackageEditForm(p) {
          selectedPackage = p
          packageFormMode = 'edit'
          populatePackageForm(p)
          $('packageFormTitle').textContent = `Edit: ${p.code || p.title || 'Package'}`
          $('packageFormHint').textContent = 'Update fields below, then save. Use × on a photo to remove it (at least one image required).'
          $('savePkg').textContent = '💾 Save Changes'
          setPackageFormVisible(true)
        }
        
        function selectPackage(p){
          openPackageEditForm(p)
          fetchPackages()
        }
        
        $('pkgImages').onchange = function(e) {
          const newFiles = Array.from(e.target.files)
          if(newFiles.length < 1) return
          const existingNames = packageImageFiles.map(f => f.name)
          const uniqueNewFiles = newFiles.filter(f => !existingNames.includes(f.name))
          packageImageFiles = [...packageImageFiles, ...uniqueNewFiles]
          updateImagePreview()
          e.target.value = ''
        }
        
        $('addMoreImages').onclick = function() {
          $('pkgImages').click()
        }
        
        function updateImagePreview() {
          const preview = $('pkgImagePreview')
          preview.innerHTML = ''
          if (packageImageFiles.length === 0) {
            preview.innerHTML = '<div class="field-hint">No new images selected</div>'
            return
          }
          preview.innerHTML = `
            <p class="field-hint" style="margin-bottom:8px">New uploads — click × to remove before saving.</p>
            <div class="image-preview-grid" id="pkgNewImagePreviewGrid"></div>`
          const grid = $('pkgNewImagePreviewGrid')
          packageImageFiles.forEach((file, i) => {
            const reader = new FileReader()
            reader.onload = function(ev) {
              const div = document.createElement('div')
              div.className = 'image-preview'
              div.innerHTML = `
                <img src="${ev.target.result}" alt="" />
                <button type="button" class="image-preview-remove" data-pkg-new-index="${i}" aria-label="Remove new image">×</button>
                <div class="image-preview__name">${file.name}</div>`
              grid.appendChild(div)
            }
            reader.readAsDataURL(file)
          })
        }

        $('pkgCurrentImages').addEventListener('click', (e) => {
          const btn = e.target.closest('[data-pkg-saved-index]')
          if (!btn) return
          e.preventDefault()
          const index = parseInt(btn.getAttribute('data-pkg-saved-index'), 10)
          if (!Number.isNaN(index)) removeSavedPackageImage(index)
        })

        $('pkgImagePreview').addEventListener('click', (e) => {
          const btn = e.target.closest('[data-pkg-new-index]')
          if (!btn) return
          e.preventDefault()
          const index = parseInt(btn.getAttribute('data-pkg-new-index'), 10)
          if (!Number.isNaN(index)) {
            packageImageFiles.splice(index, 1)
            updateImagePreview()
          }
        })
        
        async function uploadPackageImages() {
          if(packageImageFiles.length === 0) return []
          const uploadedUrls = []
          for(const file of packageImageFiles) {
            const formData = new FormData()
            formData.append('image', file)
            formData.append('bucket', 'images')
            formData.append('folder', 'packages')
            // For FormData, don't set Content-Type (browser will set it with boundary)
            const res = await fetch(apiUrl('/api/upload'), {
              method: 'POST',
              headers: uploadHeaders(),
              body: formData
            })
            if(res.ok) {
              const data = await res.json()
              uploadedUrls.push(data.url)
            } else {
              const errText = await res.text()
              console.error('Upload failed:', res.status, errText)
              alert('Failed to upload image: ' + file.name + ' (' + res.status + ')')
            }
          }
          return uploadedUrls
        }
  
        $('showCreatePkgForm').onclick = openPackageCreateForm
        $('cancelPkgForm').onclick = hidePackageForm

        $('savePkg').onclick = async () => {
          if (packageFormMode === 'create') {
            if (packageImageFiles.length === 0) {
              return alert('Please upload at least 1 image (recommended 7+)')
            }
            const uploadedUrls = await uploadPackageImages()
            if (uploadedUrls.length === 0) {
              return alert('Failed to upload images')
            }
            const body = {
              code: $('pkgCode').value,
              title: $('pkgTitle').value,
              nights: parseInt($('pkgNights').value || 0, 10),
              price: $('pkgPrice').value,
              trip_details: $('pkgTripDetails').value || null,
              inclusions: {
                flights: $('pkgIncludesFlights').checked,
                hotel: $('pkgIncludesHotel').checked,
                meal: $('pkgIncludesMeal').checked,
                vehicle: $('pkgIncludesVehicle').checked
              },
              images: uploadedUrls,
              img: uploadedUrls[0]
            }
            const res = await fetch(apiUrl('/api/packages'), { method: 'POST', headers: headers(), body: JSON.stringify(body) })
            if (res.ok) {
              alert('✅ Package created with ' + uploadedUrls.length + ' image(s)')
              hidePackageForm()
              clearPackageFormFields()
              fetchPackages()
              refreshActivityLogIfActive()
            } else {
              const errorText = await res.text()
              alert('❌ Error: ' + errorText)
            }
            return
          }

          if (packageFormMode !== 'edit' || !selectedPackage) {
            return alert('Select a package from the list to edit, or click Create New.')
          }

          const id = selectedPackage.id
          let currentImages = getPackageImages(selectedPackage)
          let newImages = []
          if (packageImageFiles.length > 0) {
            newImages = await uploadPackageImages()
            if (newImages.length === 0 && packageImageFiles.length > 0) {
              return alert('Failed to upload new images')
            }
          }
          const allImages = [...currentImages, ...newImages]
          const uniqueImages = [...new Set(allImages)]
          if (uniqueImages.length < 1) {
            return alert('At least 1 image is required')
          }
          const body = {
            code: $('pkgCode').value,
            title: $('pkgTitle').value,
            nights: parseInt($('pkgNights').value || 0, 10),
            price: $('pkgPrice').value,
            trip_details: $('pkgTripDetails').value || null,
            inclusions: {
              flights: $('pkgIncludesFlights').checked,
              hotel: $('pkgIncludesHotel').checked,
              meal: $('pkgIncludesMeal').checked,
              vehicle: $('pkgIncludesVehicle').checked
            },
            images: uniqueImages,
            img: uniqueImages[0] || ''
          }
          const res = await fetch(apiUrl('/api/packages/' + id), { method: 'PUT', headers: headers(), body: JSON.stringify(body) })
          if (res.ok) {
            alert('✅ Package updated with ' + uniqueImages.length + ' image(s)')
            packageImageFiles = []
            $('pkgImages').value = ''
            updateImagePreview()
            hidePackageForm()
            selectedPackage = null
            fetchPackages()
            refreshActivityLogIfActive()
          } else {
            const errorText = await res.text()
            alert('❌ Error: ' + errorText)
          }
        }
  
        $('deletePkg').onclick = async ()=>{
          if(!selectedPackage) return alert('Select a package from the list first')
          if(!confirm('Delete this package?')) return
          const id=selectedPackage.id
          const res = await fetch(apiUrl('/api/packages/'+id), { method:'DELETE', headers:headers() })
          if(res.ok) { 
            alert('✅ Package deleted')
            selectedPackage=null
            hidePackageForm()
            clearPackageFormFields()
            fetchPackages()
            refreshActivityLogIfActive()
          } else {
            alert('❌ Error deleting package')
          }
        }
  
        $('refreshPkgs').onclick = fetchPackages
  
        // Posts
        // Crazy Deals
        let selectedDeal = null
        let crazyDealFormMode = null

        function clearCrazyDealFormFields() {
          $('crazyDealTitle').value = ''
          $('crazyDealSubtitle').value = ''
          $('crazyDealDiscount').value = ''
          $('crazyDealEndDate').value = ''
          $('crazyDealActive').checked = true
        }

        function hideCrazyDealForm() {
          crazyDealFormMode = null
          setAdminFormPanel('crazyDealFormPanel', false)
        }

        function openCrazyDealCreateForm() {
          selectedDeal = null
          crazyDealFormMode = 'create'
          clearCrazyDealFormFields()
          $('crazyDealFormTitle').textContent = 'New crazy deal'
          $('crazyDealFormHint').textContent = 'Set title, discount, and end date for the homepage banner.'
          $('saveCrazyDeal').textContent = '💾 Create Deal'
          setAdminFormPanel('crazyDealFormPanel', true)
          fetchDeals()
        }

        function populateCrazyDealForm(d) {
          $('crazyDealTitle').value = d.title || ''
          $('crazyDealSubtitle').value = d.subtitle || ''
          $('crazyDealDiscount').value = d.discount_percent || ''
          const endDate = new Date(d.end_date)
          const localDate = new Date(endDate.getTime() - endDate.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
          $('crazyDealEndDate').value = localDate
          $('crazyDealActive').checked = d.active !== false
        }

        function openCrazyDealEditForm(d) {
          selectedDeal = d
          crazyDealFormMode = 'edit'
          populateCrazyDealForm(d)
          $('crazyDealFormTitle').textContent = `Edit: ${d.title || 'Deal'}`
          $('crazyDealFormHint').textContent = 'Update the fields below, then save.'
          $('saveCrazyDeal').textContent = '💾 Save Changes'
          setAdminFormPanel('crazyDealFormPanel', true)
        }

        async function fetchDeals(){
          try {
            const res = await fetch(apiUrl('/api/crazy-deals/all'), { headers:headers() })
            if(!res.ok) {
              $('crazyDealsList').innerHTML = `<div class="empty-state" style="color: #ef4444;"><h4>Error</h4><p>${res.status} ${res.statusText}. Please check your authentication.</p></div>`
              return
            }
            const data = await res.json()
            const list = $('crazyDealsList')
            list.innerHTML = ''
            if(!Array.isArray(data)) {
              list.innerHTML = `<div class="empty-state" style="color: #ef4444;"><h4>Error</h4><p>Invalid response format</p></div>`
              return
            }
            if(data.length === 0) {
              list.innerHTML = '<div class="empty-state"><div class="empty-state-icon">🔥</div><h4>No deals found</h4><p>Click <strong>Create New</strong> above to add your first crazy deal</p></div>'
              return
            }
            data.forEach(d=>{
              const div = document.createElement('div')
              div.className = 'list-item'
              const endDate = new Date(d.end_date).toLocaleString()
              div.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: start;">
                  <div>
                    <strong style="color: #e6eef6;">${d.title}</strong>
                    <div style="font-size: 12px; color: #94a3b8; margin-top: 4px;">
                      ${d.discount_percent || 0}% OFF • Ends: ${endDate} ${d.active ? '✓' : '✗'}
                    </div>
                  </div>
                </div>
              `
              div.onclick = ()=> openCrazyDealEditForm(d)
              if (selectedDeal && sameId(selectedDeal.id, d.id)) {
                div.classList.add('selected')
              }
              list.appendChild(div)
            })
          } catch (err) {
            $('crazyDealsList').innerHTML = `<div class="empty-state" style="color: #ef4444;"><h4>Error</h4><p>${err.message}</p></div>`
          }
        }

        $('showCreateCrazyDealForm').onclick = openCrazyDealCreateForm
        $('cancelCrazyDealForm').onclick = hideCrazyDealForm

        $('saveCrazyDeal').onclick = async ()=>{
          const endDateVal = $('crazyDealEndDate').value
          if (!endDateVal) return alert('End date is required')
          const endDate = new Date(endDateVal)
          const body = {
            title: $('crazyDealTitle').value,
            subtitle: $('crazyDealSubtitle').value || null,
            discount_percent: parseInt($('crazyDealDiscount').value, 10) || null,
            end_date: endDate.toISOString(),
            active: $('crazyDealActive').checked
          }
          if (!body.title) return alert('Title is required')

          if (crazyDealFormMode === 'create') {
            const res = await fetch(apiUrl('/api/crazy-deals'), { method:'POST', headers:headers(), body:JSON.stringify(body) })
            if(res.ok) {
              alert('✅ Deal created')
              hideCrazyDealForm()
              clearCrazyDealFormFields()
              fetchDeals()
            } else {
              alert('❌ Error: ' + await res.text())
            }
            return
          }

          if (crazyDealFormMode !== 'edit' || !selectedDeal) {
            return alert('Select a deal from the list to edit, or click Create New.')
          }
          const res = await fetch(apiUrl('/api/crazy-deals/'+selectedDeal.id), { method:'PUT', headers:headers(), body:JSON.stringify(body) })
          if(res.ok) {
            alert('✅ Deal updated')
            hideCrazyDealForm()
            selectedDeal = null
            fetchDeals()
          } else {
            alert('❌ Error: ' + await res.text())
          }
        }

        $('deleteCrazyDeal').onclick = async ()=>{
          if(!selectedDeal) return alert('Select a deal from the list first')
          if(!confirm('Delete this deal?')) return
          const res = await fetch(apiUrl('/api/crazy-deals/'+selectedDeal.id), { method:'DELETE', headers:headers() })
          if(res.ok) {
            alert('✅ Deal deleted')
            selectedDeal=null
            hideCrazyDealForm()
            clearCrazyDealFormFields()
            fetchDeals()
          } else {
            alert('❌ Error deleting deal')
          }
        }

        $('refreshCrazyDeals').onclick = fetchDeals
  
        // Affordable Destinations
        let selectedDest = null
        let destFormMode = null

        function clearDestFormFields() {
          $('destCountry').value = ''
          $('destCity').value = ''
          $('destPrice').value = ''
          $('destOrder').value = ''
          $('destActive').checked = true
        }

        function hideDestForm() {
          destFormMode = null
          setAdminFormPanel('destFormPanel', false)
        }

        function openDestCreateForm() {
          selectedDest = null
          destFormMode = 'create'
          clearDestFormFields()
          $('destFormTitle').textContent = 'New destination'
          $('destFormHint').textContent = 'Country, city, price, and display order.'
          $('saveDest').textContent = '💾 Create Destination'
          setAdminFormPanel('destFormPanel', true)
          fetchDests()
        }

        function populateDestForm(d) {
          $('destCountry').value = d.country || ''
          $('destCity').value = d.city || ''
          $('destPrice').value = d.price || ''
          $('destOrder').value = d.display_order || 0
          $('destActive').checked = d.active !== false
        }

        function openDestEditForm(d) {
          selectedDest = d
          destFormMode = 'edit'
          populateDestForm(d)
          $('destFormTitle').textContent = `Edit: ${d.country || ''}, ${d.city || ''}`
          $('destFormHint').textContent = 'Update the fields below, then save.'
          $('saveDest').textContent = '💾 Save Changes'
          setAdminFormPanel('destFormPanel', true)
        }

        async function fetchDests(){
          try {
            const res = await fetch(apiUrl('/api/affordable-destinations/all'), { headers:headers() })
            if(!res.ok) {
              $('destsList').innerHTML = `<div class="empty-state" style="color: #ef4444;"><h4>Error</h4><p>${res.status} ${res.statusText}. Please check your authentication.</p></div>`
              return
            }
            let data = await res.json()
            const list = $('destsList')
            list.innerHTML = ''
            if(!Array.isArray(data)) {
              list.innerHTML = `<div class="empty-state" style="color: #ef4444;"><h4>Error</h4><p>Invalid response format</p></div>`
              return
            }
            const searchTerm = ($('destSearch')?.value || '').toLowerCase().trim()
            const statusFilter = $('destStatusFilter')?.value || ''
            if (searchTerm) {
              data = data.filter(d =>
                (d.country || '').toLowerCase().includes(searchTerm) ||
                (d.city || '').toLowerCase().includes(searchTerm)
              )
            }
            if (statusFilter === 'active') data = data.filter(d => d.active !== false)
            if (statusFilter === 'inactive') data = data.filter(d => d.active === false)
            if(data.length === 0) {
              list.innerHTML = '<div class="empty-state"><div class="empty-state-icon">🌍</div><h4>No destinations found</h4><p>Click <strong>Create New</strong> above to add one</p></div>'
              return
            }
            data.forEach(d=>{
              const div = document.createElement('div')
              div.className = 'list-item'
              div.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: start;">
                  <div>
                    <strong style="color: #e6eef6;">${d.country}, ${d.city}</strong>
                    <div style="font-size: 12px; color: #94a3b8; margin-top: 4px;">
                      ${d.price} • Order: ${d.display_order || 0} ${d.active ? '✓' : '✗'}
                    </div>
                  </div>
                </div>
              `
              div.onclick = ()=> openDestEditForm(d)
              if (selectedDest && sameId(selectedDest.id, d.id)) {
                div.classList.add('selected')
              }
              list.appendChild(div)
            })
          } catch (err) {
            $('destsList').innerHTML = `<div class="empty-state" style="color: #ef4444;"><h4>Error</h4><p>${err.message}</p></div>`
          }
        }

        $('showCreateDestForm').onclick = openDestCreateForm
        $('cancelDestForm').onclick = hideDestForm

        $('saveDest').onclick = async ()=>{
          const body = {
            country: $('destCountry').value,
            city: $('destCity').value,
            price: $('destPrice').value,
            display_order: parseInt($('destOrder').value, 10) || 0,
            active: $('destActive').checked
          }
          if (!body.country || !body.city || !body.price) {
            return alert('Country, city, and price are required')
          }

          if (destFormMode === 'create') {
            const res = await fetch(apiUrl('/api/affordable-destinations'), { method:'POST', headers:headers(), body:JSON.stringify(body) })
            if(res.ok) {
              alert('✅ Destination created')
              hideDestForm()
              clearDestFormFields()
              fetchDests()
            } else {
              alert('❌ Error: ' + await res.text())
            }
            return
          }

          if (destFormMode !== 'edit' || !selectedDest) {
            return alert('Select a destination from the list to edit, or click Create New.')
          }
          const res = await fetch(apiUrl('/api/affordable-destinations/'+selectedDest.id), { method:'PUT', headers:headers(), body:JSON.stringify(body) })
          if(res.ok) {
            alert('✅ Destination updated')
            hideDestForm()
            selectedDest = null
            fetchDests()
          } else {
            alert('❌ Error: ' + await res.text())
          }
        }

        $('deleteDest').onclick = async ()=>{
          if(!selectedDest) return alert('Select a destination from the list first')
          if(!confirm('Delete this destination?')) return
          const res = await fetch(apiUrl('/api/affordable-destinations/'+selectedDest.id), { method:'DELETE', headers:headers() })
          if(res.ok) {
            alert('✅ Destination deleted')
            selectedDest=null
            hideDestForm()
            clearDestFormFields()
            fetchDests()
          } else {
            alert('❌ Error deleting destination')
          }
        }

        $('refreshDests').onclick = fetchDests
        window.fetchDestinations = fetchDests
  
        // Travel Trips Management
        let selectedTrip = null
        let selectedTripId = null
        let tripFormMode = null
        let tripImageFiles = []
        const tripsList = document.getElementById('tripsList')

        function getTripImages(trip) {
          if (!trip) return []
          let images = trip.images
          if (typeof images === 'string') {
            try { images = JSON.parse(images) } catch { images = [] }
          }
          if (Array.isArray(images) && images.length) return images.filter(Boolean)
          if (trip.image_url) return [trip.image_url]
          return []
        }

        function clearTripFormFields() {
          $('tripTitle').value = ''
          $('tripDescription').value = ''
          $('tripDestination').value = ''
          $('tripCountry').value = ''
          $('tripStartDate').value = ''
          $('tripEndDate').value = ''
          $('tripMaxParticipants').value = '10'
          $('tripPrice').value = ''
          $('tripRequirements').value = ''
          $('tripItinerary').value = ''
          $('tripIncluded').value = ''
          tripImageFiles = []
          $('tripImages').value = ''
          updateTripImagePreview()
          $('tripCurrentImages').innerHTML = ''
          $('tripParticipantsPanel').style.display = 'none'
        }

        function hideTripForm() {
          tripFormMode = null
          setAdminFormPanel('tripFormPanel', false)
          $('tripParticipantsPanel').style.display = 'none'
        }

        function openTripCreateForm() {
          selectedTrip = null
          selectedTripId = null
          tripFormMode = 'create'
          clearTripFormFields()
          $('tripFormTitle').textContent = 'New trip'
          $('tripFormHint').textContent = 'Fill in trip details and upload at least one image.'
          $('saveTrip').textContent = '💾 Create Trip'
          setAdminFormPanel('tripFormPanel', true)
          fetchTrips()
        }

        function populateTripForm(trip) {
          $('tripTitle').value = trip.title || ''
          $('tripDescription').value = trip.description || ''
          $('tripDestination').value = trip.destination || ''
          $('tripCountry').value = trip.country || ''
          $('tripStartDate').value = normalizeDateInput(trip.start_date)
          $('tripEndDate').value = normalizeDateInput(trip.end_date)
          $('tripMaxParticipants').value = trip.max_participants || 10
          $('tripPrice').value = trip.price_per_person || ''
          $('tripRequirements').value = trip.requirements || ''
          const itinerary = parseJsonArray(trip.itinerary)
          $('tripItinerary').value = itinerary.map(i =>
            typeof i === 'string' ? i : `${i.title || 'Day'} - ${i.description || ''}`
          ).join('\n')
          const included = parseJsonArray(trip.included)
          $('tripIncluded').value = included.map(i => (typeof i === 'string' ? i : String(i))).join('\n')
          tripImageFiles = []
          $('tripImages').value = ''
          updateTripImagePreview()
          renderTripCurrentImages()
          loadTripParticipants(trip)
        }

        function renderTripCurrentImages() {
          const currentDiv = $('tripCurrentImages')
          if (!currentDiv) return
          if (!selectedTrip || tripFormMode !== 'edit') {
            currentDiv.innerHTML = ''
            return
          }
          const currentImages = getTripImages(selectedTrip)
          if (currentImages.length === 0) {
            currentDiv.innerHTML = '<p class="field-hint">No saved images. Upload at least one before saving.</p>'
            return
          }
          currentDiv.innerHTML = `
            <p class="field-hint" style="margin-bottom:8px">Saved images — click × to remove, then save the trip.</p>
            <div class="image-preview-grid">
              ${currentImages.map((url, i) => `
                <div class="image-preview">
                  <img src="${url}" alt="" />
                  <button type="button" class="image-preview-remove" data-trip-saved-index="${i}" aria-label="Remove saved image">×</button>
                </div>
              `).join('')}
            </div>`
        }

        function removeSavedTripImage(index) {
          if (!selectedTrip || tripFormMode !== 'edit') return
          const images = getTripImages(selectedTrip)
          if (index < 0 || index >= images.length) return
          if (!confirm('Remove this image from the trip?')) return
          images.splice(index, 1)
          selectedTrip.images = images
          selectedTrip.image_url = images[0] || ''
          renderTripCurrentImages()
        }

        function openTripEditForm(trip) {
          selectedTrip = trip
          selectedTripId = trip.id
          tripFormMode = 'edit'
          populateTripForm(trip)
          $('tripFormTitle').textContent = `Edit: ${trip.title || 'Trip'}`
          $('tripFormHint').textContent = 'Update fields below. Use × on photos to remove them (at least one image required).'
          $('saveTrip').textContent = '💾 Save Changes'
          setAdminFormPanel('tripFormPanel', true)
          fetchTrips()
        }

        async function fetchTrips() {
          try {
            const res = await fetch(apiUrl('/api/travel-trips'), { headers: headers() })
            if (!res.ok) throw new Error('Failed to fetch trips')
            const trips = await res.json()
            tripsList.innerHTML = ''
            if (trips.length === 0) {
              tripsList.innerHTML = '<div class="empty-state"><div class="empty-state-icon">✈️</div><h4>No trips found</h4><p>Click <strong>Create New</strong> above to add your first travel buddy trip</p></div>'
              return
            }
            trips.forEach(t => {
              const div = document.createElement('div')
              div.className = 'list-item' + (sameId(selectedTripId, t.id) ? ' selected' : '')
              div.style.cursor = 'pointer'
              div.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: start;">
                  <div>
                    <strong style="color: #e6eef6;">${t.title}</strong>
                    <div style="font-size: 12px; color: #94a3b8; margin-top: 4px;">
                      ${t.destination}, ${t.country} • ${t.confirmed_participants ?? t.current_participants}/${t.max_participants} confirmed${(t.pending_participants || 0) > 0 ? ` · ${t.pending_participants} pending` : ''} • ${t.status}
                    </div>
                  </div>
                </div>`
              div.onclick = () => {
                fetch(apiUrl(`/api/travel-trips/${t.id}`), { headers: headers() })
                  .then(async r => {
                    if (!r.ok) {
                      const err = await r.json().catch(() => ({}))
                      throw new Error(err.error || `Failed to load trip (${r.status})`)
                    }
                    return r.json()
                  })
                  .then(trip => openTripEditForm(trip))
                  .catch(err => alert('❌ ' + err.message))
              }
              tripsList.appendChild(div)
            })
            updateStats()
          } catch (err) {
            tripsList.innerHTML = `<div class="empty-state" style="color: #ef4444;"><h4>Error</h4><p>${err.message}</p></div>`
          }
        }
  
        async function loadTripParticipants(trip) {
          const panel = $('tripParticipantsPanel')
          const list = $('tripParticipantsList')
          if (!panel || !list) return
          if (!trip || !trip.participants) {
            panel.style.display = 'none'
            return
          }
          panel.style.display = 'block'
          const participants = trip.participants
          if (participants.length === 0) {
            list.innerHTML = '<p style="color:#94a3b8;font-size:13px">No join requests yet.</p>'
            return
          }
          list.innerHTML = participants.map(p => {
            const name = p.guest_name || (p.user_id ? `User #${p.user_id}` : 'Guest')
            const contact = p.guest_email || p.guest_phone || ''
            const pStatus = (!p.status || p.status === 'pending') ? 'pending' : p.status
            const statusClass = pStatus === 'confirmed' ? 'pill-approved' : pStatus === 'cancelled' ? 'pill-rejected' : 'pill-pending'
            const actions = pStatus === 'pending' ? `
              <div class="btn-group" style="margin-top:8px">
                <button type="button" class="btn-secondary" onclick="approveTripParticipant(${p.id})">✅ Approve</button>
                <button type="button" class="btn-danger" onclick="rejectTripParticipant(${p.id})">❌ Reject</button>
              </div>
            ` : ''
            return `
              <div class="list-item" style="margin-bottom:8px">
                <div><strong>${name}</strong> <span class="${statusClass}" style="margin-left:8px">${pStatus}</span></div>
                <div style="font-size:12px;color:#94a3b8;margin-top:4px">${contact}${p.notes ? ' · ' + p.notes : ''}</div>
                ${actions}
              </div>
            `
          }).join('')
        }

        window.approveTripParticipant = async function(participantId) {
          try {
            const res = await fetch(apiUrl(`/api/travel-trips/participants/${participantId}/approve`), {
              method: 'POST',
              headers: headers()
            })
            if (!res.ok) {
              const err = await res.json()
              throw new Error(err.error || 'Approve failed')
            }
            alert('✅ Participant approved')
            if (selectedTripId) {
              fetch(apiUrl(`/api/travel-trips/${selectedTripId}`), { headers: headers() })
                .then(r => r.json())
                .then(trip => openTripEditForm(trip))
            }
            fetchRequests()
          } catch (e) {
            alert('❌ ' + e.message)
          }
        }

        window.rejectTripParticipant = async function(participantId) {
          if (!confirm('Reject this join request?')) return
          try {
            const res = await fetch(apiUrl(`/api/travel-trips/participants/${participantId}/reject`), {
              method: 'POST',
              headers: headers()
            })
            if (!res.ok) {
              const err = await res.json()
              throw new Error(err.error || 'Reject failed')
            }
            alert('Request rejected')
            if (selectedTripId) {
              fetch(apiUrl(`/api/travel-trips/${selectedTripId}`), { headers: headers() })
                .then(r => r.json())
                .then(trip => openTripEditForm(trip))
            }
            fetchRequests()
          } catch (e) {
            alert('❌ ' + e.message)
          }
        }

        $('showCreateTripForm').onclick = openTripCreateForm
        $('cancelTripForm').onclick = hideTripForm

        $('tripCurrentImages').addEventListener('click', (e) => {
          const btn = e.target.closest('[data-trip-saved-index]')
          if (!btn) return
          e.preventDefault()
          const index = parseInt(btn.getAttribute('data-trip-saved-index'), 10)
          if (!Number.isNaN(index)) removeSavedTripImage(index)
        })

        $('tripImages').onchange = function(e) {
          const newFiles = Array.from(e.target.files)
          if(newFiles.length < 1) return
          const existingNames = tripImageFiles.map(f => f.name)
          const uniqueNewFiles = newFiles.filter(f => !existingNames.includes(f.name))
          tripImageFiles = [...tripImageFiles, ...uniqueNewFiles]
          updateTripImagePreview()
          e.target.value = ''
        }
        
        $('addMoreTripImages').onclick = function() {
          $('tripImages').click()
        }
        
        function updateTripImagePreview() {
          const preview = $('tripImagePreview')
          preview.innerHTML = ''
          if (tripImageFiles.length === 0) {
            preview.innerHTML = '<div class="field-hint">No new images selected</div>'
            return
          }
          preview.innerHTML = `
            <p class="field-hint" style="margin-bottom:8px">New uploads — click × to remove before saving.</p>
            <div class="image-preview-grid" id="tripNewImagePreviewGrid"></div>`
          const grid = $('tripNewImagePreviewGrid')
          tripImageFiles.forEach((file, i) => {
            const reader = new FileReader()
            reader.onload = function(ev) {
              const div = document.createElement('div')
              div.className = 'image-preview'
              div.innerHTML = `
                <img src="${ev.target.result}" alt="" />
                <button type="button" class="image-preview-remove" data-trip-new-index="${i}" aria-label="Remove new image">×</button>
                <div class="image-preview__name">${file.name}</div>`
              grid.appendChild(div)
            }
            reader.readAsDataURL(file)
          })
        }

        $('tripImagePreview').addEventListener('click', (e) => {
          const btn = e.target.closest('[data-trip-new-index]')
          if (!btn) return
          e.preventDefault()
          const index = parseInt(btn.getAttribute('data-trip-new-index'), 10)
          if (!Number.isNaN(index)) {
            tripImageFiles.splice(index, 1)
            updateTripImagePreview()
          }
        })
  
        async function uploadTripImages() {
          if(tripImageFiles.length === 0) return []
          const uploadedUrls = []
          for(const file of tripImageFiles) {
            const formData = new FormData()
            formData.append('image', file)
            formData.append('bucket', 'images')
            formData.append('folder', 'trips')
            // For FormData, don't set Content-Type (browser will set it with boundary)
            const res = await fetch(apiUrl('/api/upload'), {
              method: 'POST',
              headers: uploadHeaders(),
              body: formData
            })
            if(res.ok) {
              const data = await res.json()
              uploadedUrls.push(data.url)
            } else {
              const errText = await res.text()
              console.error('Upload failed:', res.status, errText)
              alert('Failed to upload image: ' + file.name + ' (' + res.status + ')')
            }
          }
          return uploadedUrls
        }
  
        function buildTripPayload(currentImages) {
          const startDate = $('tripStartDate').value
          const endDate = $('tripEndDate').value
          if (!startDate || !endDate) {
            throw new Error('Start date and end date are required')
          }
          const itinerary = $('tripItinerary').value.split('\n').filter(l => l.trim()).map((line, idx) => {
            const parts = line.split(' - ')
            return parts.length > 1 ? { title: parts[0].trim(), description: parts[1].trim() } : { title: `Day ${idx + 1}`, description: line.trim() }
          })
          const included = $('tripIncluded').value.split('\n').filter(l => l.trim())
          return {
            title: $('tripTitle').value,
            description: $('tripDescription').value,
            destination: $('tripDestination').value,
            country: $('tripCountry').value,
            start_date: startDate,
            end_date: endDate,
            max_participants: parseInt($('tripMaxParticipants').value, 10) || 10,
            price_per_person: $('tripPrice').value,
            images: currentImages,
            image_url: currentImages[0] || null,
            itinerary,
            included,
            requirements: $('tripRequirements').value
          }
        }

        $('saveTrip').onclick = async () => {
          if (tripFormMode === 'create') {
            if (tripImageFiles.length === 0) {
              return alert('Please upload at least 1 image (recommended 3+)')
            }
            const uploadedUrls = await uploadTripImages()
            if (uploadedUrls.length === 0) {
              return alert('Failed to upload images')
            }
            try {
              const res = await fetch(apiUrl('/api/travel-trips'), {
                method: 'POST',
                headers: headers(),
                body: JSON.stringify(buildTripPayload(uploadedUrls))
              })
              if (!res.ok) {
                const err = await res.json()
                throw new Error(err.error || 'Failed to create trip')
              }
              alert('✅ Trip created with ' + uploadedUrls.length + ' image(s)!')
              hideTripForm()
              clearTripFormFields()
              fetchTrips()
            } catch (err) {
              alert('❌ Error: ' + err.message)
            }
            return
          }

          if (tripFormMode !== 'edit' || !selectedTripId) {
            return alert('Select a trip from the list to edit, or click Create New.')
          }

          let currentImages = getTripImages(selectedTrip)
          if (tripImageFiles.length > 0) {
            const newImageUrls = await uploadTripImages()
            currentImages = [...currentImages, ...newImageUrls].filter((img, idx, self) =>
              idx === self.findIndex(i => i === img)
            )
          }
          if (currentImages.length < 1) {
            return alert('At least 1 image is required')
          }

          try {
            const res = await fetch(apiUrl(`/api/travel-trips/${selectedTripId}`), {
              method: 'PUT',
              headers: headers(),
              body: JSON.stringify(buildTripPayload(currentImages))
            })
            if (!res.ok) {
              const err = await res.json()
              throw new Error(err.error || 'Failed to update trip')
            }
            alert('✅ Trip updated with ' + currentImages.length + ' image(s)!')
            hideTripForm()
            selectedTrip = null
            selectedTripId = null
            tripImageFiles = []
            $('tripImages').value = ''
            fetchTrips()
          } catch (err) {
            alert('❌ Error: ' + err.message)
          }
        }

        $('deleteTrip').onclick = async () => {
          if (!selectedTripId) return alert('Select a trip from the list first')
          if (!confirm('Delete this trip?')) return
          try {
            const res = await fetch(apiUrl(`/api/travel-trips/${selectedTripId}`), {
              method: 'DELETE',
              headers: headers()
            })
            if (!res.ok) throw new Error('Failed to delete trip')
            alert('✅ Trip deleted!')
            selectedTrip = null
            selectedTripId = null
            hideTripForm()
            clearTripFormFields()
            fetchTrips()
          } catch (err) {
            alert('❌ Error: ' + err.message)
          }
        }

        $('refreshTrips').onclick = fetchTrips
  
        // Calendar Deals Management
        let selectedCalDeal = null
        let calDealFormMode = null

        function clearCalDealFormFields() {
          $('calDealDate').value = ''
          $('calDealEndDate').value = ''
          $('calDealType').value = ''
          $('calDealTitle').value = ''
          $('calDealDescription').value = ''
          $('calDealDiscount').value = ''
          $('calDealActive').checked = true
        }

        function hideCalDealForm() {
          calDealFormMode = null
          setAdminFormPanel('calDealFormPanel', false)
        }

        function openCalDealCreateForm() {
          selectedCalDeal = null
          calDealFormMode = 'create'
          clearCalDealFormFields()
          $('calDealFormTitle').textContent = 'New calendar deal'
          $('calDealFormHint').textContent = 'Pick a date and deal type, then save.'
          $('saveCalDeal').textContent = '💾 Create Deal'
          setAdminFormPanel('calDealFormPanel', true)
          fetchCalendarDeals()
        }

        function populateCalDealForm(deal) {
          $('calDealDate').value = deal.deal_date || ''
          $('calDealEndDate').value = deal.deal_end_date || ''
          $('calDealType').value = deal.deal_type || ''
          $('calDealTitle').value = deal.title || ''
          $('calDealDescription').value = deal.description || ''
          $('calDealDiscount').value = deal.discount_percent || ''
          $('calDealActive').checked = deal.active !== false
        }

        function openCalDealEditForm(deal) {
          selectedCalDeal = deal
          calDealFormMode = 'edit'
          populateCalDealForm(deal)
          $('calDealFormTitle').textContent = `Edit: ${deal.deal_date || 'Deal'} — ${deal.deal_type || ''}`
          $('calDealFormHint').textContent = 'Update the fields below, then save.'
          $('saveCalDeal').textContent = '💾 Save Changes'
          setAdminFormPanel('calDealFormPanel', true)
          fetchCalendarDeals()
        }

        async function fetchCalendarDeals() {
          const dealsList = $('calDealsList')
          if (!dealsList) return
          try {
            const res = await fetch(apiUrl('/api/calendar-deals/all'), { headers: headers() })
            if (!res.ok) throw new Error('Failed to fetch deals')
            const deals = await res.json()
            dealsList.innerHTML = ''
            if (deals.length === 0) {
              dealsList.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📅</div><h4>No calendar deals found</h4><p>Click <strong>Create New</strong> above to assign a deal to a date</p></div>'
              return
            }
            deals.forEach(d => {
              const div = document.createElement('div')
              div.className = 'list-item' + (selectedCalDeal && sameId(selectedCalDeal.id, d.id) ? ' selected' : '')
              div.style.cursor = 'pointer'
              const dateLabel = d.deal_end_date && d.deal_end_date !== d.deal_date
                ? `${d.deal_date} → ${d.deal_end_date}`
                : d.deal_date
              div.innerHTML = `
                <div style="display: flex; justify-content: space-between; align-items: start;">
                  <div>
                    <strong style="color: #e6eef6;">${dateLabel}</strong> — ${d.deal_type}
                    <div style="font-size: 12px; color: #94a3b8; margin-top: 4px;">
                      ${d.title || 'No title'} ${d.active ? '✓' : '✗'}
                    </div>
                  </div>
                </div>`
              div.onclick = () => openCalDealEditForm(d)
              dealsList.appendChild(div)
            })
          } catch (err) {
            dealsList.innerHTML = `<div class="empty-state" style="color: #ef4444;"><h4>Error</h4><p>${err.message}</p></div>`
          }
        }

        $('showCreateCalDealForm').onclick = openCalDealCreateForm
        $('cancelCalDealForm').onclick = hideCalDealForm

        $('saveCalDeal').onclick = async () => {
          const dealDate = $('calDealDate').value
          const dealEndDate = $('calDealEndDate').value
          const dealType = $('calDealType').value
          if (!dealDate || !dealType) return alert('Date and deal type are required')
          if (dealEndDate && dealEndDate < dealDate) return alert('End date must be on or after start date')
          const body = {
            deal_date: dealDate,
            deal_end_date: dealEndDate || null,
            deal_type: dealType,
            title: $('calDealTitle').value || null,
            description: $('calDealDescription').value || null,
            discount_percent: parseInt($('calDealDiscount').value, 10) || null,
            active: $('calDealActive').checked
          }
          try {
            const res = await fetch(apiUrl('/api/calendar-deals'), {
              method: 'POST',
              headers: headers(),
              body: JSON.stringify(body)
            })
            if (!res.ok) {
              const err = await res.json()
              throw new Error(err.error || 'Failed to save deal')
            }
            const msg = calDealFormMode === 'create' ? '✅ Deal created!' : '✅ Deal updated!'
            alert(msg)
            hideCalDealForm()
            selectedCalDeal = null
            clearCalDealFormFields()
            fetchCalendarDeals()
          } catch (err) {
            alert('❌ Error: ' + err.message)
          }
        }

        $('deleteCalDeal').onclick = async () => {
          if (!selectedCalDeal) return alert('Select a deal from the list first')
          if (!confirm('Delete this deal?')) return
          try {
            const res = await fetch(apiUrl(`/api/calendar-deals/${selectedCalDeal.id}`), {
              method: 'DELETE',
              headers: headers()
            })
            if (!res.ok) throw new Error('Failed to delete deal')
            alert('✅ Deal deleted!')
            selectedCalDeal = null
            hideCalDealForm()
            clearCalDealFormFields()
            fetchCalendarDeals()
          } catch (err) {
            alert('❌ Error: ' + err.message)
          }
        }

        $('refreshCalDeals').onclick = fetchCalendarDeals
  
        // Requests Management
        let selectedRequestId = null
  
        function formatInlineFields(text) {
          if (!text) return ''
          // Match "Label: value" pairs; stop at next label or end
          const matches = [...text.matchAll(/([A-Za-z][\w\s'_-]{1,60}):\s*([^:]+?)(?=(?:\s+[A-Za-z][\w\s'_-]{1,60}:)|$)/g)]
          if (!matches.length) {
            return `<div style="white-space:pre-wrap;">${text}</div>`
          }
          return matches.map(m => {
            const label = (m[1] || '').replace(/_/g, ' ')
            const value = (m[2] || '').trim()
            return `<div style="margin-bottom:8px;">
              <div style="color:#94a3b8;text-transform:capitalize;">${label}:</div>
              <div style="color:#e6eef6;white-space:pre-wrap;">${value}</div>
            </div>`
          }).join('')
        }
  
        async function fetchRequests() {
          try {
            const statusFilter = $('requestStatusFilter').value
            const url = statusFilter 
              ? apiUrl(`/api/requests?status=${statusFilter}`)
              : apiUrl('/api/requests')
            
            const res = await fetch(url, { headers: headers() })
            if (!res.ok) {
              const errorText = await res.text()
              console.error('Failed to fetch requests:', errorText)
              throw new Error('Failed to fetch requests: ' + errorText)
            }
            const requests = await res.json()
            
            const usersRes = await fetch(apiUrl('/api/users'), { headers: headers() })
            const users = usersRes.ok ? await usersRes.json() : []
            const usersMap = new Map(users.map(u => [u.id, u]))
            
            const list = $('requestsList')
            if (requests.length === 0) {
              list.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📋</div><h4>No requests found</h4><p>If you just submitted a form, check:<br><small style="margin-top: 8px; display: block;">1. Make sure the requests table exists (run MIGRATION_REQUESTS.md)<br>2. Check server console for request creation logs<br>3. Try submitting a form again</small></p></div>'
              updateStats()
              return
            }
            
            list.innerHTML = requests.map((r, idx) => {
              const user = r.user_id ? usersMap.get(r.user_id) : null
              const userName = user ? user.name : (r.request_data?.name || 'Guest')
              const userEmail = user ? user.email : (r.request_data?.email || 'N/A')
              const statusClass = `status-${r.status}`
              
              return `
                <div class="list-item ${selectedRequestId === r.id ? 'selected' : ''}" onclick="selectRequest(${r.id})" style="cursor:pointer;">
                  <div style="display:flex;justify-content:space-between;align-items:start;margin-bottom:8px">
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                      <span style="background:rgba(15,183,164,0.15);color:#22d3ee;font-weight:700;font-size:12px;padding:4px 8px;border-radius:999px;">#${idx + 1}</span>
                      <strong style="color:#e6eef6;font-size:15px">${r.title}</strong>
                    </div>
                    <span class="status-badge ${statusClass}">
                      ${r.status.replace('_', ' ').toUpperCase()}
                    </span>
                  </div>
                  <div style="font-size:12px;color:#94a3b8;margin-bottom:6px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
                    <span>${r.request_type.replace('_', ' ').toUpperCase()}</span>
                    <span style="color:#e2e8f0;">•</span>
                    <span>${userName} (${userEmail})</span>
                    ${r.created_at ? `<span style="color:#e2e8f0;">•</span><span style="color:#cbd5e1;">${new Date(r.created_at).toLocaleString()}</span>` : ''}
                  </div>
                  ${r.request_data && Object.keys(r.request_data).length > 0 ? `
                    <div style="margin-top:6px;font-size:12px;color:#cfe6ff;line-height:1.5;display:flex;flex-direction:column;gap:4px;">
                      ${Object.entries(r.request_data).map(([key, value]) => `
                        <div style="display:flex;gap:6px;align-items:flex-start;flex-wrap:wrap;">
                          <span style="color:#94a3b8;text-transform:capitalize;">${key.replace(/_/g, ' ')}:</span>
                          <span style="color:#e6eef6;white-space:pre-wrap;">${(value ?? '').toString()}</span>
                        </div>
                      `).join('')}
                    </div>
                  ` : (r.description ? `<div style="font-size:12px;color:#cfe6ff;margin-top:6px;line-height:1.5;display:flex;flex-direction:column;gap:4px;">${formatInlineFields(r.description)}</div>` : '')}
                </div>
              `
            }).join('')
            updateStats()
          } catch (err) {
            $('requestsList').innerHTML = `<div class="empty-state" style="color: #ef4444;"><h4>Error</h4><p>${err.message}</p></div>`
          }
        }
  
        window.selectRequest = async function(id) {
          selectedRequestId = id
          fetchRequests()
          
          try {
            const res = await fetch(apiUrl(`/api/requests/${id}`), { headers: headers() })
            if (!res.ok) throw new Error('Failed to fetch request details')
            const request = await res.json()
            
            const usersRes = await fetch(apiUrl('/api/users'), { headers: headers() })
            const users = usersRes.ok ? await usersRes.json() : []
            const user = request.user_id ? users.find(u => u.id === request.user_id) : null
            
            const detailsDiv = $('requestDetailsContent')
            detailsDiv.innerHTML = `
              <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.1)">
                <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Request Type:</strong> 
                <span style="color:#e6eef6">${request.request_type.replace('_', ' ').toUpperCase()}</span>
              </div>
              <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.1)">
                <strong style="color:#0FB7A4;display:block;margin-bottom:4px">User:</strong> 
                <span style="color:#e6eef6">${user ? `${user.name} (${user.email})` : (request.request_data?.name || 'Guest')}</span>
              </div>
              <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.1)">
                <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Created:</strong> 
                <span style="color:#e6eef6">${new Date(request.created_at).toLocaleString()}</span>
              </div>
              ${request.description ? `
                <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.1)">
                  <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Description:</strong>
                  <div style="color:#e6eef6;margin-top:6px;line-height:1.5;display:flex;flex-direction:column;gap:4px;">${formatInlineFields(request.description)}</div>
                </div>
              ` : ''}
              ${request.request_data && Object.keys(request.request_data).length > 0 ? `
                <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.1)">
                  <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Request Data:</strong>
                  <div style="background:rgba(255,255,255,0.05);padding:12px;border-radius:6px;margin-top:6px;font-size:12px;color:#cfe6ff;line-height:1.6;display:flex;flex-direction:column;gap:6px;">
                    ${Object.entries(request.request_data).map(([key, value]) => `
                      <div>
                        <span style="color:#94a3b8;text-transform:capitalize;">${key.replace(/_/g, ' ')}:</span>
                        <div style="white-space:pre-wrap;color:#e6eef6;margin-top:2px;">${(value ?? '').toString()}</div>
                      </div>
                    `).join('')}
                  </div>
                </div>
              ` : ''}
              ${request.admin_notes ? `
                <div style="margin-bottom:12px">
                  <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Admin Notes:</strong>
                  <div style="color:#e6eef6;margin-top:6px;padding:12px;background:rgba(15,183,164,0.1);border-radius:6px;border-left:3px solid #0FB7A4;line-height:1.5">${request.admin_notes}</div>
                </div>
              ` : ''}
              ${request.payment_status ? `
                <div style="margin-bottom:12px;padding:12px;background:rgba(15,183,164,0.1);border-radius:6px;border-left:3px solid #0FB7A4">
                  <strong style="color:#0FB7A4;display:block;margin-bottom:4px">💳 Payment Status:</strong>
                  <span style="color:#e6eef6;text-transform:capitalize">${request.payment_status.replace('_', ' ')}</span>
                  ${request.payment_info && request.payment_info.amount ? `
                    <div style="margin-top:6px;color:#e6eef6">
                      Amount: ${request.payment_info.amount}
                    </div>
                  ` : ''}
                  ${request.payment_confirmed_at ? `
                    <div style="margin-top:6px;color:#10b981;font-size:12px">
                      ✅ Confirmed on ${new Date(request.payment_confirmed_at).toLocaleString()}
                    </div>
                  ` : ''}
                </div>
              ` : ''}
            `
            
            $('requestStatusUpdate').value = request.status
            $('requestAdminNotes').value = request.admin_notes || ''
            
            // Populate payment fields
            const paymentInfo = request.payment_info || {}
            $('requestPaymentStatus').value = request.payment_status || 'pending'
            $('paymentAmount').value = paymentInfo.amount || ''
            $('paymentMethod').value = paymentInfo.payment_method || 'bank_transfer'
            
            $('requestDetails').style.display = 'block'
          } catch (err) {
            alert('❌ Error loading request: ' + err.message)
          }
        }
  
        $('updateRequestStatus').onclick = async () => {
          if (!selectedRequestId) return alert('Select a request first')
          try {
            const res = await fetch(apiUrl(`/api/requests/${selectedRequestId}`), {
              method: 'PUT',
              headers: headers(),
              body: JSON.stringify({
                status: $('requestStatusUpdate').value,
                adminNotes: $('requestAdminNotes').value
              })
            })
            
            if (!res.ok) {
              const err = await res.json()
              throw new Error(err.error || 'Failed to update request')
            }
            
            alert('✅ Request updated successfully!')
            fetchRequests()
            selectRequest(selectedRequestId)
          } catch (err) {
            alert('❌ Error: ' + err.message)
          }
        }
  
        $('updatePaymentInfo').onclick = async () => {
          if (!selectedRequestId) return alert('Select a request first')
          try {
            const paymentInfo = {
              amount: $('paymentAmount').value,
              currency: $('paymentCurrency').value,
              payment_method: $('paymentMethod').value,
              bank_name: $('paymentBankName').value,
              account_name: $('paymentAccountName').value,
              account_number: $('paymentAccountNumber').value,
              instructions: $('paymentInstructions').value,
              due_date: $('paymentDueDate').value || null
            }
            
            const res = await fetch(apiUrl(`/api/requests/${selectedRequestId}`), {
              method: 'PUT',
              headers: headers(),
              body: JSON.stringify({
                paymentStatus: $('requestPaymentStatus').value,
                paymentInfo: paymentInfo
              })
            })
            
            if (!res.ok) {
              const err = await res.json()
              throw new Error(err.error || 'Failed to update payment info')
            }
            
            alert('✅ Payment information updated!')
            fetchRequests()
            selectRequest(selectedRequestId)
          } catch (err) {
            alert('❌ Error: ' + err.message)
          }
        }
  
        $('confirmPayment').onclick = async () => {
          if (!selectedRequestId) return alert('Select a request first')
          if (!confirm('Confirm that payment has been received and verified?')) return
          
          try {
            const res = await fetch(apiUrl(`/api/requests/${selectedRequestId}`), {
              method: 'PUT',
              headers: headers(),
              body: JSON.stringify({
                paymentStatus: 'payment_confirmed',
                status: 'completed' // Auto-complete when payment confirmed
              })
            })
            
            if (!res.ok) {
              const err = await res.json()
              throw new Error(err.error || 'Failed to confirm payment')
            }
            
            alert('✅ Payment confirmed! Request status updated to Completed.')
            fetchRequests()
            selectRequest(selectedRequestId)
          } catch (err) {
            alert('❌ Error: ' + err.message)
          }
        }
  
        $('refreshRequests').onclick = fetchRequests
  
        // Toasts & confirmations
        const toastContainer = document.createElement('div')
        toastContainer.className = 'toast-container'
        document.body.appendChild(toastContainer)
  
        function showToast(message, type = 'success') {
          const el = document.createElement('div')
          el.className = `toast ${type === 'error' ? 'error' : ''}`
          el.innerHTML = type === 'error' ? `⚠️ ${message}` : `✅ ${message}`
          toastContainer.appendChild(el)
          setTimeout(() => el.remove(), 4000)
        }
  
        const confirmBackdrop = document.createElement('div')
        confirmBackdrop.className = 'modal-backdrop'
        confirmBackdrop.innerHTML = `
          <div class="modal" role="dialog" aria-modal="true">
            <h4 id="confirmTitle">Confirm</h4>
            <p id="confirmMessage">Are you sure?</p>
            <div class="btn-group">
              <button id="confirmYes">Yes</button>
              <button class="btn-secondary" id="confirmNo">Cancel</button>
            </div>
          </div>
        `
        document.body.appendChild(confirmBackdrop)
  
        function confirmAction(message, onYes) {
          $('confirmMessage').textContent = message || 'Are you sure?'
          confirmBackdrop.style.display = 'flex'
          const cleanup = () => {
            confirmBackdrop.style.display = 'none'
            $('confirmYes').onclick = null
            $('confirmNo').onclick = null
          }
          $('confirmYes').onclick = () => { cleanup(); onYes && onYes() }
          $('confirmNo').onclick = cleanup
        }
  
        // Testimonials Management
        let selectedTestimonialId = null
  
        async function fetchTestimonials() {
          try {
            const statusFilter = $('testimonialStatusFilter').value
            const searchTerm = ($('testimonialSearch')?.value || '').toLowerCase().trim()
            const url = statusFilter 
              ? apiUrl(`/api/testimonials/all?status=${statusFilter}`)
              : apiUrl('/api/testimonials/all')
            
            const res = await fetch(url, { headers: headers() })
            if (!res.ok) {
              const errorText = await res.text()
              throw new Error('Failed to fetch testimonials: ' + errorText)
            }
            let testimonials = await res.json()
  
            // Local search filter
            if (searchTerm) {
              testimonials = testimonials.filter(t => {
                return (
                  (t.name || '').toLowerCase().includes(searchTerm) ||
                  (t.email || '').toLowerCase().includes(searchTerm) ||
                  (t.location || '').toLowerCase().includes(searchTerm) ||
                  (t.text || '').toLowerCase().includes(searchTerm)
                )
              })
            }
            
            const list = $('testimonialsList')
            if (testimonials.length === 0) {
              list.innerHTML = '<div class="empty-state"><div class="empty-state-icon">⭐</div><h4>No testimonials found</h4><p>Testimonials submitted by users will appear here</p></div>'
              return
            }
            
            list.innerHTML = testimonials.map(t => {
              const statusClass = t.status === 'approved' ? 'pill-approved' : t.status === 'rejected' ? 'pill-rejected' : 'pill-pending'
              const stars = '⭐'.repeat(t.rating || 5)
              return `
                <div class="list-item ${sameId(selectedTestimonialId, t.id) ? 'selected' : ''}" onclick="selectTestimonial('${t.id}')" style="cursor:pointer;">
                  <div style="display:flex;justify-content:space-between;align-items:start;margin-bottom:8px">
                    <strong style="color:#e6eef6;font-size:15px">${t.name || 'Anonymous'}</strong>
                    <span class="status-pill ${statusClass}">
                      ${t.status === 'approved' ? '✅ Approved' : t.status === 'rejected' ? '❌ Rejected' : '🟡 Pending'}
                    </span>
                  </div>
                  <div style="font-size:12px;color:#94a3b8;margin-bottom:6px">
                    ${stars} • ${t.location || 'No location'} • ${new Date(t.created_at).toLocaleDateString()}
                  </div>
                  <div style="font-size:13px;color:#cfe6ff;margin-top:6px;line-height:1.4;max-height:60px;overflow:hidden">
                    ${t.text.substring(0, 150)}${t.text.length > 150 ? '...' : ''}
                  </div>
                </div>
              `
            }).join('')
          } catch (err) {
            $('testimonialsList').innerHTML = `<div class="empty-state" style="color: #ef4444;"><h4>Error</h4><p>${err.message}</p></div>`
          }
        }
  
        window.selectTestimonial = async function(id) {
          selectedTestimonialId = id
          fetchTestimonials()
          
          try {
            const res = await fetch(apiUrl(`/api/testimonials/all`), { headers: headers() })
            if (!res.ok) throw new Error('Failed to fetch testimonial details')
            const testimonials = await res.json()
            const testimonial = testimonials.find(t => sameId(t.id, id))
            
            if (!testimonial) {
              $('testimonialDetails').style.display = 'none'
              return
            }
            
            const detailsDiv = $('testimonialDetailsContent')
            const stars = '⭐'.repeat(testimonial.rating || 5)
            detailsDiv.innerHTML = `
              <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.1)">
                <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Name:</strong> 
                <span style="color:#e6eef6">${testimonial.name || 'Anonymous'}</span>
              </div>
              ${testimonial.email ? `
                <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.1)">
                  <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Email:</strong> 
                  <span style="color:#e6eef6">${testimonial.email}</span>
                </div>
              ` : ''}
              ${testimonial.location ? `
                <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.1)">
                  <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Location:</strong> 
                  <span style="color:#e6eef6">${testimonial.location}</span>
                </div>
              ` : ''}
              <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.1)">
                <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Rating:</strong> 
                <span style="color:#e6eef6;font-size:18px">${stars}</span>
              </div>
              <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.1)">
                <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Created:</strong> 
                <span style="color:#e6eef6">${new Date(testimonial.created_at).toLocaleString()}</span>
              </div>
              <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.1)">
                <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Testimonial:</strong>
                <div style="color:#e6eef6;margin-top:6px;line-height:1.5;padding:12px;background:rgba(255,255,255,0.05);border-radius:6px">${testimonial.text}</div>
              </div>
              ${testimonial.admin_notes ? `
                <div style="margin-bottom:12px">
                  <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Admin Notes:</strong>
                  <div style="color:#e6eef6;margin-top:6px;padding:12px;background:rgba(15,183,164,0.1);border-radius:6px;border-left:3px solid #0FB7A4;line-height:1.5">${testimonial.admin_notes}</div>
                </div>
              ` : ''}
            `
            
            $('testimonialStatusUpdate').value = testimonial.status || 'pending'
            $('testimonialAdminNotes').value = testimonial.admin_notes || ''
            $('testimonialDetails').style.display = 'block'
          } catch (err) {
            alert('❌ Error: ' + err.message)
          }
        }
  
        $('updateTestimonialStatus').onclick = async () => {
          if (!selectedTestimonialId) return alert('Select a testimonial first')
          try {
            const res = await fetch(apiUrl(`/api/testimonials/${selectedTestimonialId}`), {
              method: 'PUT',
              headers: headers(),
              body: JSON.stringify({
                status: $('testimonialStatusUpdate').value,
                adminNotes: $('testimonialAdminNotes').value
              })
            })
            if (!res.ok) {
              const err = await res.json()
              throw new Error(err.error || 'Failed to update testimonial')
            }
            alert('✅ Testimonial updated!')
            fetchTestimonials()
            selectTestimonial(selectedTestimonialId)
          } catch (err) {
            alert('❌ Error: ' + err.message)
          }
        }
  
        $('approveTestimonial').onclick = async () => {
          if (!selectedTestimonialId) return alert('Select a testimonial first')
          try {
            const res = await fetch(apiUrl(`/api/testimonials/${selectedTestimonialId}`), {
              method: 'PUT',
              headers: headers(),
              body: JSON.stringify({
                status: 'approved',
                adminNotes: $('testimonialAdminNotes').value
              })
            })
            if (!res.ok) {
              const err = await res.json()
              throw new Error(err.error || 'Failed to approve testimonial')
            }
            alert('✅ Testimonial approved!')
            fetchTestimonials()
            selectTestimonial(selectedTestimonialId)
          } catch (err) {
            alert('❌ Error: ' + err.message)
          }
        }
  
        $('rejectTestimonial').onclick = async () => {
          if (!selectedTestimonialId) return alert('Select a testimonial first')
          try {
            const res = await fetch(apiUrl(`/api/testimonials/${selectedTestimonialId}`), {
              method: 'PUT',
              headers: headers(),
              body: JSON.stringify({
                status: 'rejected',
                adminNotes: $('testimonialAdminNotes').value
              })
            })
            if (!res.ok) {
              const err = await res.json()
              throw new Error(err.error || 'Failed to reject testimonial')
            }
            alert('✅ Testimonial rejected!')
            fetchTestimonials()
            selectTestimonial(selectedTestimonialId)
          } catch (err) {
            alert('❌ Error: ' + err.message)
          }
        }
  
        $('deleteTestimonial').onclick = async () => {
          if (!selectedTestimonialId) return alert('Select a testimonial first')
          if (!confirm('Delete this testimonial? This cannot be undone.')) return
          try {
            const res = await fetch(apiUrl(`/api/testimonials/${selectedTestimonialId}`), {
              method: 'DELETE',
              headers: headers()
            })
            if (!res.ok) throw new Error('Failed to delete testimonial')
            alert('✅ Testimonial deleted!')
            selectedTestimonialId = null
            $('testimonialDetails').style.display = 'none'
            fetchTestimonials()
          } catch (err) {
            alert('❌ Error: ' + err.message)
          }
        }
  
        window.fetchTestimonials = fetchTestimonials
        $('refreshTestimonials').onclick = fetchTestimonials
        const refreshTestimonialsBottom = $('refreshTestimonialsBottom')
        if (refreshTestimonialsBottom) refreshTestimonialsBottom.onclick = fetchTestimonials
  
        // User Management
        let selectedUserId = null

        function clearAdminUserFormFields() {
          $('adminUserFirstName').value = ''
          $('adminUserLastName').value = ''
          $('adminUserEmail').value = ''
          $('adminUserPhone').value = ''
          $('adminUserPassword').value = ''
          $('adminUserPasswordConfirm').value = ''
        }

        function hideAdminUserForm() {
          setAdminFormPanel('adminUserFormPanel', false)
        }

        function openAdminUserCreateForm() {
          clearAdminUserFormFields()
          setAdminFormPanel('adminUserFormPanel', true)
        }

        $('showCreateAdminForm').onclick = openAdminUserCreateForm
        $('cancelAdminUserForm').onclick = hideAdminUserForm

        $('saveAdminUser').onclick = async () => {
          const firstName = $('adminUserFirstName').value.trim()
          const lastName = $('adminUserLastName').value.trim()
          const email = $('adminUserEmail').value.trim()
          const phone = $('adminUserPhone').value.trim()
          const password = $('adminUserPassword').value
          const passwordConfirm = $('adminUserPasswordConfirm').value

          if (!firstName || !lastName) {
            return alert('First name and last name are required')
          }
          if (!email) {
            return alert('Email is required')
          }
          if (password.length < 8) {
            return alert('Password must be at least 8 characters')
          }
          if (password !== passwordConfirm) {
            return alert('Passwords do not match')
          }

          try {
            const res = await fetch(apiUrl('/api/users/admin'), {
              method: 'POST',
              headers: headers(),
              body: JSON.stringify({
                firstName,
                lastName,
                email,
                phone: phone || null,
                password
              })
            })
            const data = await res.json().catch(() => ({}))
            if (!res.ok) {
              throw new Error(data.error || 'Failed to create admin user')
            }
            alert(`✅ Admin user created: ${data.email}`)
            hideAdminUserForm()
            clearAdminUserFormFields()
            fetchUsers()
          } catch (err) {
            alert('❌ Error: ' + err.message)
          }
        }
  
        async function fetchUsers() {
          try {
            const searchTerm = $('userSearchFilter').value.trim().toLowerCase()
            const fieldFilter = $('userFieldFilter').value
            
            // Fetch users, requests, and chat messages in parallel
            const [usersRes, requestsRes, chatRes] = await Promise.all([
              fetch(apiUrl('/api/users'), { headers: headers() }),
              fetch(apiUrl('/api/requests'), { headers: headers() }),
              fetch(apiUrl('/api/chat/messages'), { headers: headers() })
            ])
            
            if (!usersRes.ok) {
              const errorText = await usersRes.text()
              throw new Error('Failed to fetch users: ' + errorText)
            }
            
            let users = await usersRes.json()
            const requests = requestsRes.ok ? await requestsRes.json() : []
            const chatMessages = chatRes.ok ? await chatRes.json() : []
            
            // Calculate pending requests and active chat for each user
            const userStats = {}
            requests.forEach(req => {
              if (req.user_id && !userStats[req.user_id]) {
                userStats[req.user_id] = { pendingRequests: 0, hasActiveChat: false }
              }
              if (req.user_id && req.status === 'pending') {
                userStats[req.user_id].pendingRequests++
              }
            })
            
            // Check for active chat (messages in last 7 days)
            const sevenDaysAgo = new Date()
            sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
            
            chatMessages.forEach(msg => {
              if (msg.user_id && !userStats[msg.user_id]) {
                userStats[msg.user_id] = { pendingRequests: 0, hasActiveChat: false }
              }
              if (msg.user_id && new Date(msg.created_at) >= sevenDaysAgo) {
                userStats[msg.user_id].hasActiveChat = true
              }
            })
            
            // Attach stats to users
            users = users.map(user => ({
              ...user,
              pendingRequests: userStats[user.id]?.pendingRequests || 0,
              hasActiveChat: userStats[user.id]?.hasActiveChat || false
            }))
            
            // Filter users based on search term and field filter
            if (searchTerm) {
              users = users.filter(user => {
                const firstName = (user.first_name || '').toLowerCase()
                const lastName = (user.last_name || '').toLowerCase()
                const email = (user.email || '').toLowerCase()
                const phone = (user.phone || '').toLowerCase()
                const name = (user.name || '').toLowerCase()
                
                if (fieldFilter === 'first_name') {
                  return firstName.includes(searchTerm) || name.includes(searchTerm)
                } else if (fieldFilter === 'last_name') {
                  return lastName.includes(searchTerm) || name.includes(searchTerm)
                } else if (fieldFilter === 'email') {
                  return email.includes(searchTerm)
                } else if (fieldFilter === 'phone') {
                  return phone.includes(searchTerm)
                } else {
                  // Search all fields
                  return firstName.includes(searchTerm) || 
                         lastName.includes(searchTerm) || 
                         email.includes(searchTerm) || 
                         phone.includes(searchTerm) ||
                         name.includes(searchTerm)
                }
              })
            }
            
            // Sort by created date (newest first)
            users.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
            
            const list = $('usersList')
            if (users.length === 0) {
              list.innerHTML = '<div class="empty-state"><div class="empty-state-icon">👥</div><h4>No users found</h4><p>' + (searchTerm ? 'Try a different search term' : 'No users registered yet') + '</p></div>'
              return
            }
            
            // Render as table
            list.innerHTML = `
              <table class="users-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Role</th>
                    <th>Pending Requests</th>
                    <th>Active Chat</th>
                    <th>Joined</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${users.map(u => {
                    const firstName = u.first_name || (u.name ? u.name.split(' ')[0] : 'N/A')
                    const lastName = u.last_name || (u.name ? u.name.split(' ').slice(1).join(' ') : '')
                    const fullName = u.name || `${firstName} ${lastName}`.trim() || 'N/A'
                    const roleBadge = u.role === 'admin' 
                      ? '<span class="badge badge-admin">ADMIN</span>'
                      : '<span class="badge badge-user">USER</span>'
                    const pendingBadge = u.pendingRequests > 0
                      ? `<span class="badge badge-pending">${u.pendingRequests}</span>`
                      : '<span class="badge badge-none">0</span>'
                    const chatBadge = u.hasActiveChat
                      ? '<span class="badge badge-active">Yes</span>'
                      : '<span class="badge badge-none">No</span>'
                    
                    return `
                      <tr class="${sameId(selectedUserId, u.id) ? 'selected' : ''}" onclick="selectUser('${u.id}')" style="cursor:pointer;">
                        <td><strong>${fullName}</strong></td>
                        <td>${u.email || 'N/A'}</td>
                        <td>${u.phone || 'N/A'}</td>
                        <td>${roleBadge}</td>
                        <td>${pendingBadge}</td>
                        <td>${chatBadge}</td>
                        <td>${new Date(u.created_at).toLocaleDateString()}</td>
                        <td><button class="btn-secondary" style="padding: 4px 8px; font-size: 11px;" onclick="event.stopPropagation(); selectUser('${u.id}')">View</button></td>
                      </tr>
                    `
                  }).join('')}
                </tbody>
              </table>
            `
          } catch (err) {
            $('usersList').innerHTML = `<div class="empty-state" style="color: #ef4444;"><h4>Error</h4><p>${err.message}</p></div>`
          }
        }
  
        window.selectUser = async function(id) {
          selectedUserId = id
          fetchUsers()
          
          try {
            const res = await fetch(apiUrl('/api/users'), { headers: headers() })
            if (!res.ok) throw new Error('Failed to fetch user details')
            const users = await res.json()
            const user = users.find(u => sameId(u.id, id))
            
            if (!user) {
              $('userDetails').style.display = 'none'
              return
            }
            
            const firstName = user.first_name || (user.name ? user.name.split(' ')[0] : 'N/A')
            const lastName = user.last_name || (user.name ? user.name.split(' ').slice(1).join(' ') : '')
            const fullName = user.name || `${firstName} ${lastName}`.trim() || 'N/A'
            
            const detailsDiv = $('userDetailsContent')
            detailsDiv.innerHTML = `
              <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.1)">
                <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Full Name:</strong> 
                <span style="color:#e6eef6">${fullName}</span>
              </div>
              ${firstName && lastName ? `
                <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.1)">
                  <strong style="color:#0FB7A4;display:block;margin-bottom:4px">First Name:</strong> 
                  <span style="color:#e6eef6">${firstName}</span>
                </div>
                <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.1)">
                  <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Last Name:</strong> 
                  <span style="color:#e6eef6">${lastName}</span>
                </div>
              ` : ''}
              <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.1)">
                <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Email:</strong> 
                <span style="color:#e6eef6">${user.email || 'N/A'}</span>
              </div>
              <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.1)">
                <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Phone:</strong> 
                <span style="color:#e6eef6">${user.phone || 'N/A'}</span>
              </div>
              <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.1)">
                <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Role:</strong> 
                <span style="color:#e6eef6;text-transform:capitalize">${user.role || 'user'}</span>
              </div>
              ${user.gender ? `
                <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.1)">
                  <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Gender:</strong> 
                  <span style="color:#e6eef6;text-transform:capitalize">${user.gender.replace('_', ' ')}</span>
                </div>
              ` : ''}
              ${user.age_range ? `
                <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.1)">
                  <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Age Range:</strong> 
                  <span style="color:#e6eef6">${user.age_range}</span>
                </div>
              ` : ''}
              <div style="margin-bottom:12px;padding-bottom:12px;border-bottom:1px solid rgba(255,255,255,0.1)">
                <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Member Since:</strong> 
                <span style="color:#e6eef6">${new Date(user.created_at).toLocaleString()}</span>
              </div>
              ${user.updated_at && user.updated_at !== user.created_at ? `
                <div style="margin-bottom:12px">
                  <strong style="color:#0FB7A4;display:block;margin-bottom:4px">Last Updated:</strong> 
                  <span style="color:#e6eef6">${new Date(user.updated_at).toLocaleString()}</span>
                </div>
              ` : ''}
            `
            
            $('userDetails').style.display = 'block'
          } catch (err) {
            alert('❌ Error: ' + err.message)
          }
        }
  
        $('refreshUsers').onclick = fetchUsers

        const ACTIVITY_ENTITY_LABELS = {
          admin_user: 'Admin User',
          package: 'Package',
          travel_trip: 'Travel Buddy',
          calendar_deal: 'Calendar Deal',
          crazy_deal: 'Crazy Deal',
          destination: 'Destination',
          testimonial: 'Testimonial',
          request: 'Request',
          trip_participant: 'Trip Join',
          chat: 'Live Chat',
        }

        const ACTIVITY_ACTION_LABELS = {
          create: 'Create',
          update: 'Update',
          delete: 'Delete',
          approve: 'Approve',
          reject: 'Reject',
        }

        function activityActionBadge(action) {
          const cls = action === 'create' ? 'badge-active'
            : action === 'delete' ? 'badge-admin'
            : action === 'approve' ? 'badge-active'
            : action === 'reject' ? 'badge-admin'
            : 'badge-pending'
          const label = ACTIVITY_ACTION_LABELS[action] || action
          return `<span class="badge ${cls}">${label}</span>`
        }

        function refreshActivityLogIfActive() {
          if ($('view-activity')?.classList.contains('active')) {
            fetchActivityLog()
          }
        }

        async function fetchActivityLog() {
          const list = $('activityList')
          if (!list) return
          try {
            const entityType = $('activityEntityFilter')?.value || ''
            const action = $('activityActionFilter')?.value || ''
            const params = new URLSearchParams({ limit: '200' })
            if (entityType) params.set('entityType', entityType)
            if (action) params.set('action', action)

            const res = await fetch(apiUrl(`/api/admin/activity?${params}`), { headers: headers() })
            if (!res.ok) {
              const err = await res.json().catch(() => ({}))
              throw new Error(err.error || `Failed to load activity (${res.status})`)
            }
            const logs = await res.json()
            if (!Array.isArray(logs) || logs.length === 0) {
              list.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📋</div><h4>No activity recorded yet</h4><p>Admin actions will appear here once the activity log table is set up and actions are performed.</p></div>'
              return
            }

            list.innerHTML = `
              <table class="users-table">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Admin</th>
                    <th>Action</th>
                    <th>Type</th>
                    <th>Summary</th>
                  </tr>
                </thead>
                <tbody>
                  ${logs.map((log) => {
                    const when = new Date(log.created_at).toLocaleString()
                    const admin = log.admin_name || log.admin_email || 'Unknown'
                    const typeLabel = ACTIVITY_ENTITY_LABELS[log.entity_type] || log.entity_type
                    const summary = String(log.summary || '').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                    return `
                      <tr>
                        <td style="white-space:nowrap;font-size:12px;color:var(--muted)">${when}</td>
                        <td><strong>${admin}</strong></td>
                        <td>${activityActionBadge(log.action)}</td>
                        <td>${typeLabel}</td>
                        <td>${summary}</td>
                      </tr>
                    `
                  }).join('')}
                </tbody>
              </table>
            `
          } catch (err) {
            list.innerHTML = `<div class="empty-state" style="color: #ef4444;"><h4>Error</h4><p>${err.message}</p></div>`
          }
        }

        $('refreshActivity').onclick = fetchActivityLog
        window.fetchActivityLog = fetchActivityLog
  
        trackInterval(setInterval(() => {
          if (document.visibilityState === 'visible') {
            fetchRequests()
            updateStats()
            refreshActivityLogIfActive()
          }
        }, 30000))
  
        // Initial load — router loads data for the active view
        initAdminRouter()
  
        // Chat Sidebar Functions
        var chatSidebarCollapsed = false
        var chatActiveTab = 'chat'
        var chatMessages = []
        var chatConversations = []
        var chatUnreadCount = 0
        var selectedChatSessionId = null
        var chatMessagesLoadSeq = 0
        var lastMessagesFingerprint = ''
        var lastConversationsFingerprint = ''
        var chatConversationsLoading = false
        var chatConversationsQueued = false
        var chatSocket = null
        var usersMap = new Map() // Map user_id to user object
        const QUICK_REPLIES = [
          "Hello! How can I help you today?",
          "Thanks for reaching out!",
          "I'll get back to you shortly.",
          "Is there anything else I can help with?"
        ]
  
        function toggleChatSidebar() {
          chatSidebarCollapsed = !chatSidebarCollapsed
          const sidebar = $('chatSidebar')
          const collapsed = $('chatCollapsed')
          const expanded = $('chatExpanded')
          
          if (chatSidebarCollapsed) {
            sidebar.classList.add('collapsed')
            collapsed.style.display = 'flex'
            expanded.style.display = 'none'
          } else {
            sidebar.classList.remove('collapsed')
            collapsed.style.display = 'none'
            expanded.style.display = 'block'
          }
        }
  
        function switchChatTab(tab) {
          chatActiveTab = tab
          const convView = $('chatConversationsView')
          const chatView = $('chatChatView')
          if (convView) convView.style.display = 'block'
          if (chatView) chatView.style.display = 'block'
          if (tab === 'conversations') {
            loadChatConversations()
          } else if (selectedChatSessionId) {
            loadChatMessages(selectedChatSessionId)
          }
        }
  
        function chatMessageHtml(msg) {
          const isAdminMessage = !!msg.is_admin
          const sender = msg.sender_name || (isAdminMessage ? 'Admin' : 'User')
          const senderColor = isAdminMessage ? '#0FB7A4' : 'rgba(255,255,255,0.7)'
          const safeMessage = String(msg.message).replace(/</g, '&lt;').replace(/>/g, '&gt;')
          const time = new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          return `
            <div style="display: flex; justify-content: ${isAdminMessage ? 'flex-end' : 'flex-start'}; margin-bottom: 12px;">
              <div class="chat-message ${isAdminMessage ? 'admin' : 'user'}" style="max-width: 80%;">
                <div style="font-size: 11px; font-weight: 600; color: ${senderColor}; margin-bottom: 4px;">${sender}</div>
                <div style="font-size: 13px;">${safeMessage}</div>
                <div style="font-size: 10px; color: rgba(255,255,255,0.6); margin-top: 4px;">${time}</div>
              </div>
            </div>
          `
        }

        function messagesFingerprint(messages, sessionId) {
          return messages
            .filter((msg) => sameId(msg.session_id, sessionId))
            .map((msg) => `${msg.id}:${msg.created_at}`)
            .join('|')
        }

        async function loadChatMessages(sessionId = null) {
          const targetSessionId = sessionId || selectedChatSessionId
          const container = $('chatMessages')

          if (!targetSessionId) {
            if (container) {
              container.innerHTML = '<div style="text-align: center; color: rgba(255,255,255,0.5); padding: 40px 20px;">Select a conversation to view messages</div>'
            }
            lastMessagesFingerprint = ''
            return
          }

          const loadSeq = ++chatMessagesLoadSeq

          try {
            const res = await fetch(apiUrl(`/api/chat/messages?sessionId=${encodeURIComponent(targetSessionId)}`), {
              headers: headers()
            })

            if (loadSeq !== chatMessagesLoadSeq) return
            if (!sameId(targetSessionId, selectedChatSessionId)) return

            if (res.ok) {
              chatMessages = await res.json()
              renderChatMessages(targetSessionId)
            } else {
              console.error('Failed to load messages:', res.status)
              if (container) {
                container.innerHTML = '<div style="text-align: center; color: rgba(255,255,255,0.5); padding: 40px 20px;">Failed to load messages</div>'
              }
              lastMessagesFingerprint = ''
            }
          } catch (err) {
            if (loadSeq !== chatMessagesLoadSeq) return
            console.error('Failed to load chat messages:', err)
            if (container) {
              container.innerHTML = '<div style="text-align: center; color: rgba(255,255,255,0.5); padding: 40px 20px;">Error loading messages</div>'
            }
            lastMessagesFingerprint = ''
          }
        }

        function renderChatMessages(sessionId = selectedChatSessionId) {
          const container = $('chatMessages')
          if (!container) return

          if (!sessionId) {
            container.innerHTML = '<div style="text-align: center; color: rgba(255,255,255,0.5); padding: 40px 20px;">Select a conversation to view messages</div>'
            lastMessagesFingerprint = ''
            return
          }

          const filteredMessages = chatMessages.filter((msg) => sameId(msg.session_id, sessionId))
          const fingerprint = messagesFingerprint(chatMessages, sessionId)

          if (fingerprint === lastMessagesFingerprint && container.childElementCount > 0) {
            return
          }

          lastMessagesFingerprint = fingerprint

          if (filteredMessages.length === 0) {
            container.innerHTML = '<div style="text-align: center; color: rgba(255,255,255,0.5); padding: 40px 20px;">No messages yet. Start the conversation!</div>'
            return
          }

          const nearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 80
          container.innerHTML = filteredMessages.map((msg) => chatMessageHtml(msg)).join('')
          if (nearBottom) {
            container.scrollTop = container.scrollHeight
          }
        }

        function appendChatMessage(message) {
          if (!sameId(message.session_id, selectedChatSessionId)) return

          const exists = chatMessages.some((msg) => sameId(msg.id, message.id))
          if (exists) return

          chatMessages.push(message)
          lastMessagesFingerprint = messagesFingerprint(chatMessages, selectedChatSessionId)

          const container = $('chatMessages')
          if (!container) return

          const emptyState = container.querySelector('div[style*="text-align: center"]')
          if (emptyState && !container.querySelector('.chat-message')) {
            container.innerHTML = ''
          }

          container.insertAdjacentHTML('beforeend', chatMessageHtml(message))
          container.scrollTop = container.scrollHeight
        }

        function upsertConversationFromMessage(message) {
          const sessionId = message.session_id
          let conv = chatConversations.find((item) => sameId(item.sessionId, sessionId))

          if (!conv) {
            conv = {
              sessionId,
              lastMessage: message,
              unread: !message.is_admin && !message.read_at ? 1 : 0,
              userId: message.user_id || null,
              customerSenderName: !message.is_admin ? message.sender_name : null,
              displayName: null
            }
            chatConversations.unshift(conv)
          } else {
            conv.lastMessage = message
            if (!message.is_admin) {
              if (message.user_id != null) conv.userId = message.user_id
              if (message.sender_name) conv.customerSenderName = message.sender_name
              if (!message.read_at && !sameId(sessionId, selectedChatSessionId)) {
                conv.unread = (conv.unread || 0) + 1
              }
            }
            chatConversations.sort((a, b) => {
              const aTime = a.lastMessage ? new Date(a.lastMessage.created_at).getTime() : 0
              const bTime = b.lastMessage ? new Date(b.lastMessage.created_at).getTime() : 0
              return bTime - aTime
            })
          }

          renderChatConversations()
        }

        function initChatSocket() {
          if (chatSocket) return

          const socketBase = getApiBase() || window.location.origin
          chatSocket = io(socketBase, { transports: ['websocket', 'polling'] })

          chatSocket.on('new_message', (message) => {
            upsertConversationFromMessage(message)
            appendChatMessage(message)
            syncUnreadFromConversations()
          })
        }

        function disconnectChatSocket() {
          if (chatSocket) {
            chatSocket.disconnect()
            chatSocket = null
          }
        }
  
        async function loadUsers() {
          try {
            if (!usersMap) {
              usersMap = new Map()
            }
            const res = await fetch(apiUrl('/api/users'), { headers: headers() })
            if (res.ok) {
              const users = await res.json()
              usersMap.clear()
              users.forEach(user => {
                usersMap.set(String(user.id), user)
              })
            }
          } catch (err) {
            console.error('Failed to load users:', err)
          }
        }
  
        function formatUserDisplayName(user) {
          if (!user) return null
          if (user.first_name || user.last_name) {
            return `${user.first_name || ''} ${user.last_name || ''}`.trim()
          }
          return user.name || user.email || null
        }

        function getUserNameFromSession(conv) {
          const sessionId = typeof conv === 'string' ? conv : conv.sessionId
          if (typeof conv === 'object' && conv.displayName) {
            return conv.displayName
          }
          if (typeof conv === 'object' && conv.userId != null) {
            const name = formatUserDisplayName(usersMap.get(String(conv.userId)))
            if (name) return name
          }
          const match = String(sessionId).match(/^user_(\d+)/)
          if (match) {
            const name = formatUserDisplayName(usersMap.get(String(match[1])))
            if (name) return name
          }
          const customerName = typeof conv === 'object' ? conv.customerSenderName : null
          if (customerName && !['Admin', 'BT2 Support'].includes(customerName)) {
            return customerName
          }
          if (String(sessionId).startsWith('guest_')) {
            return customerName || 'Guest User'
          }
          return customerName || 'Guest User'
        }
  
        function formatLastMessageTime(timestamp) {
          if (!timestamp) return ''
          
          const now = new Date()
          const msgTime = new Date(timestamp)
          const diffMs = now - msgTime
          const diffMins = Math.floor(diffMs / 60000)
          const diffHours = Math.floor(diffMs / 3600000)
          const diffDays = Math.floor(diffMs / 86400000)
          
          // Less than 1 minute ago
          if (diffMins < 1) {
            return 'Just now'
          }
          // Less than 1 hour ago
          if (diffMins < 60) {
            return `${diffMins}m ago`
          }
          // Less than 24 hours ago
          if (diffHours < 24) {
            return `${diffHours}h ago`
          }
          // Less than 7 days ago
          if (diffDays < 7) {
            return `${diffDays}d ago`
          }
          // Older than 7 days - show date
          const isToday = msgTime.toDateString() === now.toDateString()
          const isYesterday = diffDays === 1
          
          if (isToday) {
            return msgTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          } else if (isYesterday) {
            return 'Yesterday'
          } else {
            return msgTime.toLocaleDateString([], { month: 'short', day: 'numeric' })
          }
        }
  
        async function loadChatConversations(options = {}) {
          const { skipMessages = false } = options

          if (chatConversationsLoading) {
            chatConversationsQueued = true
            return
          }

          chatConversationsLoading = true

          try {
            await loadUsers()

            const res = await fetch(apiUrl('/api/chat/sessions'), { headers: headers() })

            if (!res.ok) {
              const errorText = await res.text()
              console.error('Failed to fetch chat sessions:', res.status, errorText)
              $('chatConversationsList').innerHTML = `<div style="text-align: center; color: rgba(255,255,255,0.5); padding: 40px 20px;">Error loading conversations: ${res.status}</div>`
              return
            }

            const sessions = await res.json()
            chatConversations = sessions.map((session) => ({
              sessionId: session.sessionId,
              lastMessage: session.lastMessage,
              unread: session.unreadCount || 0,
              userId: session.userId,
              displayName: session.displayName,
              customerSenderName: session.customerSenderName
            }))

            if (chatConversations.length === 0) {
              selectedChatSessionId = null
            } else if (selectedChatSessionId) {
              const stillExists = chatConversations.some((conv) => sameId(conv.sessionId, selectedChatSessionId))
              if (!stillExists) {
                selectedChatSessionId = chatConversations[0].sessionId
              }
            } else {
              selectedChatSessionId = chatConversations[0].sessionId
            }

            renderChatConversations()
            syncUnreadFromConversations()

            if (!skipMessages && chatActiveTab === 'chat' && selectedChatSessionId) {
              loadChatMessages(selectedChatSessionId)
            }
          } catch (err) {
            console.error('Failed to load conversations:', err)
            $('chatConversationsList').innerHTML = `<div style="text-align: center; color: rgba(255,255,255,0.5); padding: 40px 20px;">Error: ${err.message}</div>`
          } finally {
            chatConversationsLoading = false
            if (chatConversationsQueued) {
              chatConversationsQueued = false
              loadChatConversations(options)
            }
          }
        }

        function conversationsFingerprint() {
          return chatConversations
            .map((conv) => {
              const lastId = conv.lastMessage?.id || ''
              const lastAt = conv.lastMessage?.created_at || ''
              return `${conv.sessionId}:${conv.unread}:${lastId}:${lastAt}`
            })
            .join(';')
        }

        function renderChatConversations() {
          const container = $('chatConversationsList')
          if (!container) return

          if (chatConversations.length === 0) {
            container.innerHTML = '<div style="text-align: center; color: rgba(255,255,255,0.5); padding: 40px 20px;">No active conversations</div>'
            lastConversationsFingerprint = ''
            return
          }

          const fingerprint = conversationsFingerprint()
          if (fingerprint === lastConversationsFingerprint && container.querySelector('.chat-conversation-item')) {
            container.querySelectorAll('.chat-conversation-item').forEach((el) => {
              const sid = el.getAttribute('data-session-id')
              el.classList.toggle('active', sameId(sid, selectedChatSessionId))
            })
            return
          }

          lastConversationsFingerprint = fingerprint

          const escAttr = (val) =>
            String(val)
              .replace(/&/g, '&amp;')
              .replace(/"/g, '&quot;')
              .replace(/'/g, '&#39;')
              .replace(/</g, '&lt;')

          container.innerHTML = chatConversations.map((conv) => {
            const userName = getUserNameFromSession(conv)
            const lastMessageTime = conv.lastMessage ? formatLastMessageTime(conv.lastMessage.created_at) : ''
            const isActive = sameId(conv.sessionId, selectedChatSessionId)
            const preview = conv.lastMessage
              ? String(conv.lastMessage.message).replace(/</g, '&lt;').replace(/>/g, '&gt;')
              : ''
            return `
            <div class="chat-conversation-item ${isActive ? 'active' : ''}" data-session-id="${escAttr(conv.sessionId)}" role="button" tabindex="0">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                <span style="font-size: 13px; font-weight: 600; color: #e6eef6;">${escAttr(userName)}</span>
                <div style="display: flex; align-items: center; gap: 6px;">
                  ${lastMessageTime ? `<span style="font-size: 10px; color: rgba(255,255,255,0.5);">${lastMessageTime}</span>` : ''}
                  ${conv.unread > 0 ? `<span style="background: #ef4444; color: white; font-size: 10px; padding: 2px 6px; border-radius: 10px;">${conv.unread}</span>` : ''}
                </div>
              </div>
              ${preview ? `<div style="font-size: 11px; color: rgba(255,255,255,0.6); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${preview}</div>` : ''}
            </div>
          `
          }).join('')
        }

        function selectChatConversation(sessionId) {
          if (sameId(sessionId, selectedChatSessionId)) return
          selectedChatSessionId = sessionId
          chatMessagesLoadSeq++
          lastMessagesFingerprint = ''
          renderChatConversations()
          loadChatMessages(sessionId)
        }
  
        async function sendChatMessage(e) {
          e.preventDefault()
          const input = $('chatInput')
          const message = input.value.trim()
          if (!message) return
  
          // Require a selected session
          if (!selectedChatSessionId) {
            alert('Please select a conversation first')
            return
          }
  
          input.value = ''
          
          try {
            const res = await fetch(apiUrl('/api/chat/messages'), {
              method: 'POST',
              headers: headers(),
              body: JSON.stringify({
                sessionId: selectedChatSessionId,
                senderName: 'Admin',
                message: message,
                isAdmin: true
              })
            })
            
            if (res.ok) {
              const data = await res.json().catch(() => ({}))
              if (data.message) {
                upsertConversationFromMessage(data.message)
                appendChatMessage(data.message)
              } else if (!chatSocket?.connected) {
                await loadChatMessages(selectedChatSessionId)
              }
              await loadChatConversations({ skipMessages: true })
              syncUnreadFromConversations()
            } else {
              const error = await res.text()
              console.error('Failed to send message:', error)
              alert('Failed to send message')
            }
          } catch (err) {
            console.error('Failed to send message:', err)
            alert('Failed to send message')
          }
        }
  
        function renderQuickReplies() {
          const container = $('chatQuickReplies')
          container.innerHTML = QUICK_REPLIES.map((reply, index) => `
            <button type="button" class="quick-reply-btn" data-quick-reply-index="${index}">${reply.substring(0, 30)}...</button>
          `).join('')
        }

        function initChatSidebarHandlers() {
          const list = $('chatConversationsList')
          if (list && !list.dataset.chatBound) {
            list.dataset.chatBound = '1'
            list.addEventListener('click', (e) => {
              const item = e.target.closest('.chat-conversation-item[data-session-id]')
              if (item) selectChatConversation(item.getAttribute('data-session-id'))
            })
            list.addEventListener('keydown', (e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return
              const item = e.target.closest('.chat-conversation-item[data-session-id]')
              if (!item) return
              e.preventDefault()
              selectChatConversation(item.getAttribute('data-session-id'))
            })
          }

          const quick = $('chatQuickReplies')
          if (quick && !quick.dataset.chatBound) {
            quick.dataset.chatBound = '1'
            quick.addEventListener('click', (e) => {
              const btn = e.target.closest('[data-quick-reply-index]')
              if (!btn) return
              const idx = parseInt(btn.getAttribute('data-quick-reply-index'), 10)
              const input = $('chatInput')
              if (input && QUICK_REPLIES[idx]) input.value = QUICK_REPLIES[idx]
            })
          }

          const form = $('chatInputForm')
          if (form && !form.dataset.chatBound) {
            form.dataset.chatBound = '1'
            form.addEventListener('submit', sendChatMessage)
          }
        }

        window.switchChatTab = switchChatTab
        window.toggleChatSidebar = toggleChatSidebar
        window.sendChatMessage = sendChatMessage
        window.selectChatConversation = selectChatConversation
  
        function syncUnreadFromConversations() {
          chatUnreadCount = chatConversations.reduce((total, conv) => total + (conv.unread || 0), 0)
          setNavBadge('badgeChat', chatUnreadCount)

          const tabBadge = $('chatTabBadge')
          if (tabBadge) {
            if (chatUnreadCount > 0) {
              tabBadge.textContent = chatUnreadCount > 9 ? '9+' : chatUnreadCount
              tabBadge.style.display = 'inline-block'
            } else {
              tabBadge.style.display = 'none'
            }
          }
        }

        async function updateUnreadCount() {
          if (chatConversations.length > 0) {
            syncUnreadFromConversations()
            return
          }

          try {
            const res = await fetch(apiUrl('/api/chat/sessions'), { headers: headers() })
            if (res.ok) {
              const sessions = await res.json()
              chatConversations = sessions.map((session) => ({
                sessionId: session.sessionId,
                lastMessage: session.lastMessage,
                unread: session.unreadCount || 0,
                userId: session.userId,
                displayName: session.displayName,
                customerSenderName: session.customerSenderName
              }))
              syncUnreadFromConversations()
            }
          } catch (err) {
            console.error('Failed to update unread count:', err)
          }
        }
  
        // Initialize chat sidebar
        initChatSidebarHandlers()
        renderQuickReplies()
        initChatSocket()
        loadChatConversations()

        trackInterval(setInterval(() => {
          if (document.visibilityState !== 'visible') return

          const chatViewActive = $('view-chat')?.classList.contains('active')
          if (!chatViewActive) {
            updateUnreadCount()
            return
          }

          const socketLive = chatSocket?.connected
          if (!socketLive && selectedChatSessionId) {
            loadChatMessages(selectedChatSessionId)
          }
          loadChatConversations({ skipMessages: socketLive })
        }, 30000))
  
        function handleGoToPublicSite() {
          navigateToPublicSite()
        }
        window.goToPublicSite = handleGoToPublicSite

        function handleLogout() {
          if (confirm('Are you sure you want to logout?')) {
            logout()
          }
        }
        window.handleLogout = handleLogout

  return {
    showView,
    cleanup() {
      disconnectChatSocket()
      intervals.forEach((id) => clearInterval(id))
    },
  }
}
