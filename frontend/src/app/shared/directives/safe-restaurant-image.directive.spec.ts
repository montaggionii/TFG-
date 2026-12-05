import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SafeRestaurantImageDirective } from './safe-restaurant-image.directive';
import { RestauranteService } from '../../core/services/restaurante.service';

@Component({
  standalone: true,
  imports: [SafeRestaurantImageDirective],
  template: `<img [appSafeRestaurantImage]="source" [imageFallback]="fallback">`
})
class HostComponent {
  source: any = null;
  fallback: string | undefined;
}

describe('SafeRestaurantImageDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let img: HTMLImageElement;
  let restauranteServiceStub: {
    resolveRestaurantImage: jasmine.Spy;
    restaurantPlaceholder: string;
  };

  beforeEach(() => {
    restauranteServiceStub = {
      resolveRestaurantImage: jasmine.createSpy('resolveRestaurantImage').and.returnValue('resolved.jpg'),
      restaurantPlaceholder: 'assets/img/rest-placeholder.png'
    };

    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [{ provide: RestauranteService, useValue: restauranteServiceStub }]
    });

    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.detectChanges();
    img = fixture.nativeElement.querySelector('img');
  });

  it('en el primer cambio resuelve la imagen a través de RestauranteService y la fija como src', () => {
    expect(restauranteServiceStub.resolveRestaurantImage).toHaveBeenCalledWith(null);
    expect(img.getAttribute('src')).toBe('resolved.jpg');
  });

  it('empieza en estado "cargando" y pasa a "cargada" al disparar el evento load', () => {
    expect(img.classList.contains('ff-image-loading')).toBe(true);
    expect(img.classList.contains('ff-image-loaded')).toBe(false);

    img.dispatchEvent(new Event('load'));
    fixture.detectChanges();

    expect(img.classList.contains('ff-image-loading')).toBe(false);
    expect(img.classList.contains('ff-image-loaded')).toBe(true);
  });

  it('un cambio de "source" vuelve a resolver la imagen y reinicia el estado de carga/fallback', () => {
    img.dispatchEvent(new Event('load'));
    fixture.detectChanges();

    restauranteServiceStub.resolveRestaurantImage.calls.reset();
    restauranteServiceStub.resolveRestaurantImage.and.returnValue('otra.jpg');
    host.source = { id: 7 };
    fixture.detectChanges();

    expect(restauranteServiceStub.resolveRestaurantImage).toHaveBeenCalledWith({ id: 7 });
    expect(img.getAttribute('src')).toBe('otra.jpg');
    expect(img.classList.contains('ff-image-loading')).toBe(true);
    expect(img.classList.contains('ff-image-loaded')).toBe(false);
    expect(img.classList.contains('ff-image-fallback')).toBe(false);
  });

  it('onError usa el imageFallback explícito si se indicó, no el placeholder del servicio', () => {
    host.fallback = 'custom-fallback.jpg';
    fixture.detectChanges();

    img.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(img.getAttribute('src')).toBe('custom-fallback.jpg');
    expect(img.classList.contains('ff-image-fallback')).toBe(true);
  });

  it('onError cae en el placeholder del servicio si no se indicó imageFallback', () => {
    img.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(img.getAttribute('src')).toBe('assets/img/rest-placeholder.png');
    expect(img.classList.contains('ff-image-fallback')).toBe(true);
  });

  it('un segundo error ya sobre el fallback no vuelve a reescribirlo (evita el bucle de error infinito)', () => {
    img.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    const srcTrasElPrimerError = img.getAttribute('src');

    img.dispatchEvent(new Event('error'));
    fixture.detectChanges();

    expect(img.getAttribute('src')).toBe(srcTrasElPrimerError);
    expect(img.classList.contains('ff-image-loading')).toBe(false);
    expect(img.classList.contains('ff-image-loaded')).toBe(true);
    expect(img.classList.contains('ff-image-fallback')).toBe(true);
  });
});
